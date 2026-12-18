"""Study Planner, 48-Hour Exam Rescue, Autonomous Recovery, and Focus Studio routes."""
from __future__ import annotations

from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.planning import FocusSession, StudyPlan, StudySession
from app.models.user import User
from app.services.planner_engine import (
    apply_recovery_proposals,
    evaluate_end_of_day_recovery,
    generate_adaptive_study_plan,
    generate_two_night_exam_rescue,
)

router = APIRouter(prefix="/api/planning", tags=["Study Planner, Exam Rescue & Focus"])


class PlanGenerateRequest(BaseModel):
    horizon_days: int = Field(default=7, ge=1, le=21)
    daily_hours: Optional[float] = Field(default=None, ge=1.0, le=12.0)


class SessionUpdateRequest(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(planned|in_progress|completed|missed|skipped)$")
    actual_minutes: Optional[int] = Field(default=None, ge=0, le=600)
    scheduled_date: Optional[date] = None
    start_time: Optional[str] = None
    notes: Optional[str] = None


class ExamRescueRequest(BaseModel):
    subject_id: int
    exam_datetime: datetime
    available_hours: float = Field(default=16.0, ge=2.0, le=40.0)
    sleep_hours_per_night: float = Field(default=6.5, ge=4.0, le=9.0)
    weak_topic_ids: List[int] = Field(default_factory=list)
    strategy: str = Field(default="balanced", pattern="^(balanced|high_priority|recovery)$")


class RecoveryApplyRequest(BaseModel):
    missed_session_ids: List[int]


class FocusStartRequest(BaseModel):
    subject_id: Optional[int] = None
    topic_id: Optional[int] = None
    mode: str = Field(default="pomodoro", pattern="^(pomodoro|deep_work|custom)$")
    planned_minutes: int = Field(default=25, ge=5, le=180)
    ambient_sound: str = Field(default="none", max_length=32)
    session_goal: str = ""


class FocusFinishRequest(BaseModel):
    actual_minutes: int = Field(ge=0, le=300)
    completed: bool = True


@router.get("/current")
def get_current_plan(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    plan = (
        db.query(StudyPlan)
        .filter(StudyPlan.user_id == current_user.id, StudyPlan.status == "active")
        .order_by(StudyPlan.created_at.desc())
        .first()
    )
    if not plan:
        return {"plan": None, "sessions": []}
    sessions = (
        db.query(StudySession)
        .filter(StudySession.plan_id == plan.id, StudySession.user_id == current_user.id)
        .order_by(StudySession.scheduled_date.asc(), StudySession.start_time.asc())
        .all()
    )
    return {
        "plan": {
            "id": plan.id,
            "title": plan.title,
            "plan_type": plan.plan_type,
            "start_date": plan.start_date.isoformat(),
            "end_date": plan.end_date.isoformat(),
            "status": plan.status,
        },
        "sessions": [
            {
                "id": s.id,
                "subject_id": s.subject_id,
                "topic_id": s.topic_id,
                "title": s.title,
                "session_type": s.session_type,
                "scheduled_date": s.scheduled_date.isoformat(),
                "start_time": s.start_time,
                "end_time": s.end_time,
                "duration_minutes": s.duration_minutes,
                "status": s.status,
                "actual_minutes": s.actual_minutes,
                "notes": s.notes,
                "explanation": s.explanation,
            }
            for s in sessions
        ],
    }


@router.post("/generate")
def generate_plan(payload: PlanGenerateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return generate_adaptive_study_plan(
        db,
        current_user.id,
        horizon_days=payload.horizon_days,
        daily_hours_override=payload.daily_hours,
    )


@router.patch("/sessions/{session_id}")
def update_study_session(
    session_id: int,
    payload: SessionUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sess = db.query(StudySession).filter(StudySession.id == session_id, StudySession.user_id == current_user.id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Study session not found.")
    if payload.status is not None:
        sess.status = payload.status
        if payload.status == "completed" and sess.actual_minutes == 0:
            sess.actual_minutes = sess.duration_minutes
    if payload.actual_minutes is not None:
        sess.actual_minutes = payload.actual_minutes
    if payload.scheduled_date is not None:
        sess.scheduled_date = payload.scheduled_date
    if payload.start_time is not None:
        sess.start_time = payload.start_time
    if payload.notes is not None:
        sess.notes = payload.notes
    db.commit()
    db.refresh(sess)
    return {"id": sess.id, "status": sess.status, "scheduled_date": sess.scheduled_date.isoformat()}


@router.post("/exam-rescue")
def run_exam_rescue(payload: ExamRescueRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        return generate_two_night_exam_rescue(
            db,
            current_user.id,
            subject_id=payload.subject_id,
            exam_datetime=payload.exam_datetime,
            available_hours=payload.available_hours,
            sleep_hours_per_night=payload.sleep_hours_per_night,
            weak_topic_ids=payload.weak_topic_ids,
            strategy=payload.strategy,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/recovery-check")
def check_recovery(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return evaluate_end_of_day_recovery(db, current_user.id)


@router.post("/recovery-apply")
def apply_recovery(payload: RecoveryApplyRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    updated = apply_recovery_proposals(db, current_user.id, payload.missed_session_ids)
    return {"applied": True, "rescheduled_count": updated}


# --- FOCUS STUDIO ---
@router.get("/focus")
def list_focus_sessions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sessions = (
        db.query(FocusSession)
        .filter(FocusSession.user_id == current_user.id)
        .order_by(FocusSession.started_at.desc())
        .limit(30)
        .all()
    )
    total_minutes = sum(s.actual_minutes for s in sessions)
    completed_count = sum(1 for s in sessions if s.completed)
    distinct_days = sorted({s.started_at.date() for s in sessions if s.completed}, reverse=True)
    return {
        "stats": {
            "total_sessions": len(sessions),
            "completed_sessions": completed_count,
            "total_minutes": total_minutes,
            "active_days_count": len(distinct_days),
        },
        "sessions": [
            {
                "id": s.id,
                "mode": s.mode,
                "planned_minutes": s.planned_minutes,
                "actual_minutes": s.actual_minutes,
                "ambient_sound": s.ambient_sound,
                "session_goal": s.session_goal,
                "completed": s.completed,
                "started_at": s.started_at.isoformat(),
            }
            for s in sessions
        ],
    }


@router.post("/focus", status_code=status.HTTP_201_CREATED)
def start_focus_session(payload: FocusStartRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fs = FocusSession(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        mode=payload.mode,
        planned_minutes=payload.planned_minutes,
        ambient_sound=payload.ambient_sound,
        session_goal=payload.session_goal.strip(),
        completed=False,
    )
    db.add(fs)
    db.commit()
    db.refresh(fs)
    return {"id": fs.id, "started_at": fs.started_at.isoformat()}


@router.patch("/focus/{focus_id}")
def finish_focus_session(focus_id: int, payload: FocusFinishRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fs = db.query(FocusSession).filter(FocusSession.id == focus_id, FocusSession.user_id == current_user.id).first()
    if not fs:
        raise HTTPException(status_code=404, detail="Focus session not found.")
    fs.actual_minutes = payload.actual_minutes
    fs.completed = payload.completed
    fs.ended_at = datetime.now(timezone.utc)
    db.commit()
    return {"id": fs.id, "completed": fs.completed, "actual_minutes": fs.actual_minutes}
