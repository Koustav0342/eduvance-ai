"""Academic core routes: Dashboard, Subjects, Syllabus, Attendance, Assignments, Prerequisites, Formulas."""
from __future__ import annotations

import csv
import io
import json
import math
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import validate_upload
from app.models.academics import (
    Assignment,
    AttendanceRecord,
    Subject,
    Topic,
    TopicFormula,
    TopicPrerequisite,
    Unit,
)
from app.models.intelligence import AgentExecution, Notification
from app.models.planning import FocusSession, StudyPlan, StudySession
from app.models.pyq import ExtractedQuestion, PYQDocument
from app.models.user import StudentProfile, User
from app.services.demo_seed import seed_makaut_template_for_user
from app.services.document_proc import extract_document_text, parse_syllabus_structure
from app.services.ml_lab import recommend_next_topics
from app.services.wellbeing import compute_pressure_radar

router = APIRouter(prefix="/api/academics", tags=["Academic Core"])


class SubjectCreate(BaseModel):
    code: str = Field(min_length=2, max_length=32)
    name: str = Field(min_length=2, max_length=180)
    credits: float = Field(default=4.0, ge=0.5, le=10.0)
    semester: int = Field(default=5, ge=1, le=10)
    difficulty_rating: int = Field(default=3, ge=1, le=5)
    exam_date: Optional[date] = None
    professor: str = ""


class UnitCreate(BaseModel):
    unit_number: int = Field(default=1, ge=1, le=20)
    title: str = Field(min_length=2, max_length=200)
    description: str = ""


class TopicCreate(BaseModel):
    title: str = Field(min_length=2, max_length=220)
    subtopics: List[str] = Field(default_factory=list)
    difficulty: int = Field(default=3, ge=1, le=5)
    estimated_hours: float = Field(default=2.0, ge=0.5, le=20.0)


class TopicUpdate(BaseModel):
    title: Optional[str] = None
    learning_status: Optional[str] = None
    difficulty: Optional[int] = Field(default=None, ge=1, le=5)
    estimated_hours: Optional[float] = Field(default=None, ge=0.5, le=20.0)
    actual_hours: Optional[float] = Field(default=None, ge=0.0, le=100.0)


class PrerequisiteCreate(BaseModel):
    topic_id: int
    prerequisite_topic_id: int
    relation_type: str = "requires"


class FormulaCreate(BaseModel):
    topic_id: int
    title: str = Field(min_length=2, max_length=160)
    expression: str = Field(min_length=1, max_length=1000)
    notes: str = ""


class AttendanceCreate(BaseModel):
    subject_id: int
    class_date: date
    status: str = Field(pattern="^(present|absent|cancelled)$")
    notes: str = ""


class AttendanceSimulate(BaseModel):
    subject_id: int
    planned_absences: int = Field(ge=0, le=50)
    planned_attends: int = Field(default=0, ge=0, le=50)


class AssignmentCreate(BaseModel):
    subject_id: Optional[int] = None
    title: str = Field(min_length=2, max_length=200)
    description: str = ""
    due_date: datetime
    estimated_hours: float = Field(default=2.0, ge=0.5, le=50.0)
    priority: str = Field(default="medium", pattern="^(low|medium|high|critical)$")
    subtasks: List[dict] = Field(default_factory=list)


class AssignmentUpdate(BaseModel):
    title: Optional[str] = None
    status: Optional[str] = Field(default=None, pattern="^(pending|in_progress|completed)$")
    priority: Optional[str] = Field(default=None, pattern="^(low|medium|high|critical)$")
    due_date: Optional[datetime] = None
    subtasks: Optional[List[dict]] = None


@router.get("/dashboard")
def get_command_center(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Real database-backed Student Command Center aggregation (zero fabricated stats)."""
    uid = current_user.id
    today = date.today()
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == uid).first()
    subjects = db.query(Subject).filter(Subject.user_id == uid).all()
    topics = db.query(Topic).filter(Topic.user_id == uid).all()
    assignments = db.query(Assignment).filter(Assignment.user_id == uid).order_by(Assignment.due_date.asc()).all()
    att_records = db.query(AttendanceRecord).filter(AttendanceRecord.user_id == uid).all()
    pyq_docs = db.query(PYQDocument).filter(PYQDocument.user_id == uid, PYQDocument.processing_status == "completed").all()
    pyq_questions_cnt = db.query(ExtractedQuestion).filter(ExtractedQuestion.user_id == uid).count()
    focus_sessions = db.query(FocusSession).filter(FocusSession.user_id == uid).all()
    recent_agents = (
        db.query(AgentExecution)
        .filter(AgentExecution.user_id == uid)
        .order_by(AgentExecution.created_at.desc())
        .limit(5)
        .all()
    )
    unread_notifs = (
        db.query(Notification)
        .filter(Notification.user_id == uid, Notification.is_read.is_(False))
        .count()
    )

    total_topics = len(topics)
    completed_topics = sum(1 for t in topics if t.learning_status in ("completed", "mastered"))
    syllabus_pct = round(100.0 * completed_topics / total_topics, 1) if total_topics else 0.0

    subject_progress = []
    for s in subjects:
        st = [t for t in topics if t.subject_id == s.id]
        sc = sum(1 for t in st if t.learning_status in ("completed", "mastered"))
        spct = round(100.0 * sc / len(st), 1) if st else 0.0
        s_att = [r for r in att_records if r.subject_id == s.id and r.status != "cancelled"]
        s_pres = sum(1 for r in s_att if r.status == "present")
        att_pct = round(100.0 * s_pres / len(s_att), 1) if s_att else None
        subject_progress.append(
            {
                "id": s.id,
                "code": s.code,
                "name": s.name,
                "exam_date": s.exam_date.isoformat() if s.exam_date else None,
                "days_to_exam": (s.exam_date - today).days if s.exam_date else None,
                "topics_total": len(st),
                "topics_completed": sc,
                "completion_pct": spct,
                "attendance_pct": att_pct,
            }
        )

    # Today's study sessions from active plan
    active_plan = (
        db.query(StudyPlan)
        .filter(StudyPlan.user_id == uid, StudyPlan.status == "active")
        .order_by(StudyPlan.created_at.desc())
        .first()
    )
    today_sessions = []
    weekly_minutes = 0
    if active_plan:
        all_plan_sessions = db.query(StudySession).filter(StudySession.plan_id == active_plan.id).all()
        today_sessions = [
            {
                "id": ss.id,
                "title": ss.title,
                "session_type": ss.session_type,
                "start_time": ss.start_time,
                "end_time": ss.end_time,
                "duration_minutes": ss.duration_minutes,
                "status": ss.status,
                "explanation": ss.explanation,
            }
            for ss in all_plan_sessions
            if ss.scheduled_date == today
        ]
        weekly_minutes = sum(ss.actual_minutes for ss in all_plan_sessions if ss.status == "completed")

    focus_minutes_7d = sum(
        f.actual_minutes
        for f in focus_sessions
        if f.started_at.replace(tzinfo=timezone.utc) >= datetime.now(timezone.utc) - timedelta(days=7)
    )

    # Attendance overall
    valid_att = [r for r in att_records if r.status != "cancelled"]
    overall_att_pct = round(100.0 * sum(1 for r in valid_att if r.status == "present") / len(valid_att), 1) if valid_att else None

    pressure = compute_pressure_radar(db, uid)
    ai_recs = recommend_next_topics(db, uid, limit=4)

    return {
        "user": {"id": current_user.id, "full_name": current_user.full_name, "is_demo": current_user.is_demo},
        "profile": {
            "country": profile.country if profile else "",
            "education_level": profile.education_level if profile else "Undergraduate",
            "institution_type": profile.institution_type if profile else "University",
            "university": profile.university if profile else "",
            "programme": profile.programme if profile else "",
            "department": profile.department if profile else "",
            "term_system": profile.term_system if profile else "Semester",
            "semester": profile.semester if profile else 1,
            "marking_scheme": profile.marking_scheme if profile else "",
            "academic_language": profile.academic_language if profile else "English",
            "attendance_threshold": profile.attendance_threshold if profile else 75.0,
            "onboarding_completed": profile.onboarding_completed if profile else False,
        },
        "metrics": {
            "subjects_count": len(subjects),
            "syllabus_completion_pct": syllabus_pct,
            "topics_completed": completed_topics,
            "topics_total": total_topics,
            "overall_attendance_pct": overall_att_pct,
            "pending_assignments_count": sum(1 for a in assignments if a.status != "completed"),
            "pyq_papers_analysed": len(pyq_docs),
            "pyq_questions_extracted": pyq_questions_cnt,
            "focus_minutes_7d": focus_minutes_7d,
            "planned_completed_hours_7d": round(weekly_minutes / 60.0, 1),
            "unread_notifications": unread_notifs,
        },
        "subject_progress": subject_progress,
        "today_schedule": today_sessions,
        "upcoming_assignments": [
            {
                "id": a.id,
                "title": a.title,
                "due_date": a.due_date.isoformat(),
                "priority": a.priority,
                "status": a.status,
                "estimated_hours": a.estimated_hours,
            }
            for a in assignments
            if a.status != "completed"
        ][:5],
        "wellbeing": {
            "workload_band": pressure["workload_band"],
            "workload_index": pressure["workload_index"],
            "non_clinical_disclaimer": pressure["non_clinical_disclaimer"],
        },
        "ai_recommendations": ai_recs,
        "recent_agent_activity": [
            {
                "id": ex.id,
                "intent": ex.intent,
                "status": ex.status,
                "execution_ms": ex.execution_ms,
                "created_at": ex.created_at.isoformat(),
            }
            for ex in recent_agents
        ],
    }


@router.post("/seed-makaut-template")
def load_makaut_template(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    res = seed_makaut_template_for_user(db, current_user, with_demo_history=False)
    return res


@router.get("/subjects")
def list_subjects(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).order_by(Subject.id.asc()).all()
    out = []
    for s in subjects:
        units = db.query(Unit).filter(Unit.subject_id == s.id).order_by(Unit.unit_number.asc()).all()
        units_out = []
        total_t = 0
        done_t = 0
        for u in units:
            topics = db.query(Topic).filter(Topic.unit_id == u.id).order_by(Topic.id.asc()).all()
            total_t += len(topics)
            done_t += sum(1 for t in topics if t.learning_status in ("completed", "mastered"))
            units_out.append(
                {
                    "id": u.id,
                    "unit_number": u.unit_number,
                    "title": u.title,
                    "description": u.description,
                    "topics": [
                        {
                            "id": t.id,
                            "title": t.title,
                            "subtopics": json.loads(t.subtopics_json or "[]"),
                            "learning_status": t.learning_status,
                            "difficulty": t.difficulty,
                            "estimated_hours": t.estimated_hours,
                            "actual_hours": t.actual_hours,
                            "mastery_prob": t.mastery_prob,
                            "pyq_importance_score": t.pyq_importance_score,
                        }
                        for t in topics
                    ],
                }
            )
        out.append(
            {
                "id": s.id,
                "code": s.code,
                "name": s.name,
                "credits": s.credits,
                "semester": s.semester,
                "difficulty_rating": s.difficulty_rating,
                "exam_date": s.exam_date.isoformat() if s.exam_date else None,
                "professor": s.professor,
                "completion_pct": round(100.0 * done_t / total_t, 1) if total_t else 0.0,
                "units": units_out,
            }
        )
    return out


@router.post("/subjects", status_code=status.HTTP_201_CREATED)
def create_subject(payload: SubjectCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subj = Subject(
        user_id=current_user.id,
        code=payload.code.strip().upper(),
        name=payload.name.strip(),
        credits=payload.credits,
        semester=payload.semester,
        difficulty_rating=payload.difficulty_rating,
        exam_date=payload.exam_date,
        professor=payload.professor.strip(),
    )
    db.add(subj)
    db.commit()
    db.refresh(subj)
    return {"id": subj.id, "code": subj.code, "name": subj.name}


@router.delete("/subjects/{subject_id}")
def delete_subject(subject_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    db.delete(subj)
    db.commit()
    return {"deleted": True}


@router.post("/subjects/{subject_id}/units", status_code=status.HTTP_201_CREATED)
def create_unit(subject_id: int, payload: UnitCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    unit = Unit(subject_id=subj.id, unit_number=payload.unit_number, title=payload.title.strip(), description=payload.description)
    db.add(unit)
    db.commit()
    db.refresh(unit)
    return {"id": unit.id, "unit_number": unit.unit_number, "title": unit.title}


@router.post("/units/{unit_id}/topics", status_code=status.HTTP_201_CREATED)
def create_topic(unit_id: int, payload: TopicCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    unit = db.query(Unit).filter(Unit.id == unit_id).first()
    if not unit:
        raise HTTPException(status_code=404, detail="Unit not found.")
    subj = db.query(Subject).filter(Subject.id == unit.subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=403, detail="Unauthorized unit access.")
    topic = Topic(
        unit_id=unit.id,
        subject_id=subj.id,
        user_id=current_user.id,
        title=payload.title.strip(),
        subtopics_json=json.dumps(payload.subtopics),
        difficulty=payload.difficulty,
        estimated_hours=payload.estimated_hours,
    )
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return {"id": topic.id, "title": topic.title, "learning_status": topic.learning_status}


@router.patch("/topics/{topic_id}")
def update_topic(topic_id: int, payload: TopicUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    topic = db.query(Topic).filter(Topic.id == topic_id, Topic.user_id == current_user.id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found.")
    valid_statuses = {"not_started", "learning", "needs_revision", "completed", "mastered"}
    if payload.learning_status is not None:
        if payload.learning_status not in valid_statuses:
            raise HTTPException(status_code=400, detail="Invalid learning_status.")
        topic.learning_status = payload.learning_status
        if payload.learning_status == "completed" and topic.mastery_prob < 0.72:
            topic.mastery_prob = 0.75
        elif payload.learning_status == "mastered":
            topic.mastery_prob = max(topic.mastery_prob, 0.88)
        elif payload.learning_status == "needs_revision":
            topic.mastery_prob = min(topic.mastery_prob, 0.5)
    if payload.title:
        topic.title = payload.title.strip()
    if payload.difficulty is not None:
        topic.difficulty = payload.difficulty
    if payload.estimated_hours is not None:
        topic.estimated_hours = payload.estimated_hours
    if payload.actual_hours is not None:
        topic.actual_hours = payload.actual_hours
    db.commit()
    db.refresh(topic)
    return {"id": topic.id, "learning_status": topic.learning_status, "mastery_prob": topic.mastery_prob}


@router.post("/subjects/{subject_id}/syllabus-upload")
async def upload_syllabus_pdf(
    subject_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    content = await file.read()
    validate_upload(file.filename or "syllabus.pdf", content, {".pdf", ".txt", ".md"})
    extraction = extract_document_text(content, file.filename or "syllabus.pdf")
    parsed_units = parse_syllabus_structure(extraction.full_text)
    created_units = 0
    created_topics = 0
    for u_item in parsed_units:
        unit = Unit(subject_id=subj.id, unit_number=u_item["unit_number"], title=u_item["title"])
        db.add(unit)
        db.commit()
        db.refresh(unit)
        created_units += 1
        for t_title in u_item["topics"][:25]:
            db.add(Topic(unit_id=unit.id, subject_id=subj.id, user_id=current_user.id, title=t_title))
            created_topics += 1
        db.commit()
    return {
        "units_created": created_units,
        "topics_created": created_topics,
        "warnings": extraction.warnings,
        "injection_flags_filtered": len(extraction.injection_flags),
    }


@router.post("/prerequisites", status_code=status.HTTP_201_CREATED)
def add_prerequisite(payload: PrerequisiteCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    t1 = db.query(Topic).filter(Topic.id == payload.topic_id, Topic.user_id == current_user.id).first()
    t2 = db.query(Topic).filter(Topic.id == payload.prerequisite_topic_id, Topic.user_id == current_user.id).first()
    if not t1 or not t2 or t1.id == t2.id:
        raise HTTPException(status_code=400, detail="Valid distinct topics required.")
    pr = TopicPrerequisite(
        user_id=current_user.id,
        topic_id=t1.id,
        prerequisite_topic_id=t2.id,
        relation_type=payload.relation_type,
    )
    db.add(pr)
    db.commit()
    return {"id": pr.id}


@router.post("/formulas", status_code=status.HTTP_201_CREATED)
def add_formula(payload: FormulaCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    t = db.query(Topic).filter(Topic.id == payload.topic_id, Topic.user_id == current_user.id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Topic not found.")
    f = TopicFormula(topic_id=t.id, user_id=current_user.id, title=payload.title, expression=payload.expression, notes=payload.notes)
    db.add(f)
    db.commit()
    return {"id": f.id}


# --- ATTENDANCE INTELLIGENCE ---
def _compute_attendance_summary_for_subject(records: list[AttendanceRecord], threshold_pct: float) -> dict:
    valid = [r for r in records if r.status != "cancelled"]
    total = len(valid)
    present = sum(1 for r in valid if r.status == "present")
    absent = total - present
    pct = round(100.0 * present / total, 2) if total > 0 else 100.0
    req = threshold_pct / 100.0

    # Remaining permissible absences while staying >= threshold: (present / (total + x)) >= req => x <= (present / req) - total
    if total == 0:
        permissible_absences = 0
        classes_needed = 0
    elif pct >= threshold_pct:
        permissible_absences = max(0, int(math.floor((present / req) - total)))
        classes_needed = 0
    else:
        permissible_absences = 0
        # (present + y) / (total + y) >= req => y >= (req*total - present) / (1 - req)
        denom = max(1e-6, 1.0 - req)
        classes_needed = max(0, int(math.ceil((req * total - present) / denom)))

    return {
        "total_classes": total,
        "present": present,
        "absent": absent,
        "percentage": pct,
        "threshold_pct": threshold_pct,
        "status": "safe" if (total == 0 or pct >= threshold_pct) else "below_threshold",
        "permissible_absences": permissible_absences,
        "classes_needed_to_recover": classes_needed,
    }


@router.get("/attendance/summary")
def get_attendance_summary(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == current_user.id).first()
    threshold = profile.attendance_threshold if profile else 75.0
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).all()
    records = db.query(AttendanceRecord).filter(AttendanceRecord.user_id == current_user.id).order_by(AttendanceRecord.class_date.desc()).all()

    by_subj = []
    for s in subjects:
        s_recs = [r for r in records if r.subject_id == s.id]
        stats = _compute_attendance_summary_for_subject(s_recs, threshold)
        by_subj.append({"subject_id": s.id, "code": s.code, "name": s.name, **stats})

    overall = _compute_attendance_summary_for_subject(records, threshold)
    return {
        "threshold_pct": threshold,
        "overall": overall,
        "subjects": by_subj,
        "recent_records": [
            {
                "id": r.id,
                "subject_id": r.subject_id,
                "class_date": r.class_date.isoformat(),
                "status": r.status,
                "notes": r.notes,
            }
            for r in records[:30]
        ],
    }


@router.post("/attendance", status_code=status.HTTP_201_CREATED)
def log_attendance(payload: AttendanceCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subj = db.query(Subject).filter(Subject.id == payload.subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    rec = AttendanceRecord(
        user_id=current_user.id,
        subject_id=subj.id,
        class_date=payload.class_date,
        status=payload.status,
        notes=payload.notes,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return {"id": rec.id, "status": rec.status}


@router.post("/attendance/csv")
async def import_attendance_csv(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content = await file.read()
    validate_upload(file.filename or "attendance.csv", content, {".csv"})
    text = content.decode("utf-8", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    subjects = {s.code.upper(): s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    imported = 0
    for row in reader:
        code = (row.get("subject_code") or row.get("code") or "").strip().upper()
        st = (row.get("status") or "").strip().lower()
        dt_str = (row.get("date") or row.get("class_date") or "").strip()
        if code in subjects and st in ("present", "absent", "cancelled"):
            try:
                dt = date.fromisoformat(dt_str)
            except Exception:
                dt = date.today()
            db.add(AttendanceRecord(user_id=current_user.id, subject_id=subjects[code].id, class_date=dt, status=st, notes="CSV import"))
            imported += 1
    db.commit()
    return {"imported_records": imported}


@router.post("/attendance/simulate")
def simulate_attendance(payload: AttendanceSimulate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == current_user.id).first()
    threshold = profile.attendance_threshold if profile else 75.0
    recs = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.user_id == current_user.id, AttendanceRecord.subject_id == payload.subject_id, AttendanceRecord.status != "cancelled")
        .all()
    )
    present = sum(1 for r in recs if r.status == "present") + payload.planned_attends
    total = len(recs) + payload.planned_attends + payload.planned_absences
    projected_pct = round(100.0 * present / max(1, total), 2)
    return {
        "projected_percentage": projected_pct,
        "threshold_pct": threshold,
        "meets_requirement": projected_pct >= threshold,
        "projected_present": present,
        "projected_total": total,
    }


# --- ASSIGNMENTS & DEADLINES ---
@router.get("/assignments")
def list_assignments(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(Assignment).filter(Assignment.user_id == current_user.id).order_by(Assignment.due_date.asc()).all()
    subjects = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}

    # Conflict detection: >=2 pending assignments due within 24h of each other
    pending = [a for a in items if a.status != "completed"]
    conflicts = []
    for i in range(len(pending) - 1):
        d1 = pending[i].due_date.replace(tzinfo=timezone.utc) if pending[i].due_date.tzinfo is None else pending[i].due_date
        d2 = pending[i + 1].due_date.replace(tzinfo=timezone.utc) if pending[i + 1].due_date.tzinfo is None else pending[i + 1].due_date
        diff_h = abs((d2 - d1).total_seconds()) / 3600.0
        if diff_h <= 24.0:
            conflicts.append(
                f"Deadline cluster: '{pending[i].title}' and '{pending[i+1].title}' are due within {diff_h:.0f} hours."
            )

    return {
        "conflicts": conflicts,
        "assignments": [
            {
                "id": a.id,
                "subject_id": a.subject_id,
                "subject_code": subjects[a.subject_id].code if a.subject_id in subjects else None,
                "title": a.title,
                "description": a.description,
                "due_date": a.due_date.isoformat(),
                "estimated_hours": a.estimated_hours,
                "priority": a.priority,
                "status": a.status,
                "subtasks": json.loads(a.subtasks_json or "[]"),
            }
            for a in items
        ],
    }


@router.post("/assignments", status_code=status.HTTP_201_CREATED)
def create_assignment(payload: AssignmentCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subtasks = payload.subtasks
    if not subtasks and payload.estimated_hours >= 2.5:
        subtasks = [
            {"title": "Review requirements & formulas", "done": False},
            {"title": "Draft core solution / implementation", "done": False},
            {"title": "Verify edge cases & format submission", "done": False},
        ]
    a = Assignment(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        due_date=payload.due_date,
        estimated_hours=payload.estimated_hours,
        priority=payload.priority,
        status="pending",
        subtasks_json=json.dumps(subtasks),
    )
    db.add(a)
    db.commit()
    db.refresh(a)
    return {"id": a.id, "title": a.title, "subtasks": subtasks}


@router.patch("/assignments/{assignment_id}")
def update_assignment(assignment_id: int, payload: AssignmentUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = db.query(Assignment).filter(Assignment.id == assignment_id, Assignment.user_id == current_user.id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    if payload.title is not None:
        a.title = payload.title.strip()
    if payload.status is not None:
        a.status = payload.status
        a.completed_at = datetime.now(timezone.utc) if payload.status == "completed" else None
    if payload.priority is not None:
        a.priority = payload.priority
    if payload.due_date is not None:
        a.due_date = payload.due_date
    if payload.subtasks is not None:
        a.subtasks_json = json.dumps(payload.subtasks)
    db.commit()
    db.refresh(a)
    return {"id": a.id, "status": a.status}


@router.delete("/assignments/{assignment_id}")
def delete_assignment(assignment_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = db.query(Assignment).filter(Assignment.id == assignment_id, Assignment.user_id == current_user.id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    db.delete(a)
    db.commit()
    return {"deleted": True}
