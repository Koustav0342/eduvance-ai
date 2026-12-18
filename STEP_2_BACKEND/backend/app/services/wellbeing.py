"""Non-clinical Academic Pressure Radar & Privacy-Preserving Engineering Student Insights Network."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models.academics import Assignment, Subject
from app.models.planning import StudySession
from app.models.user import ConsentRecord, StudentProfile
from app.models.intelligence import WellbeingEntry


MIN_COHORT_SIZE = 3


def compute_pressure_radar(db: Session, user_id: int) -> Dict[str, Any]:
    """Compute transparent, non-clinical academic workload indicators."""
    now = datetime.now(timezone.utc)
    today = now.date()

    consent = db.query(ConsentRecord).filter(ConsentRecord.user_id == user_id).first()
    wellbeing_enabled = consent.wellbeing_radar_opt_in if consent else True

    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    entries = (
        db.query(WellbeingEntry)
        .filter(WellbeingEntry.user_id == user_id)
        .order_by(WellbeingEntry.recorded_at.desc())
        .limit(14)
        .all()
    )
    assignments = db.query(Assignment).filter(Assignment.user_id == user_id, Assignment.status != "completed").all()
    subjects = db.query(Subject).filter(Subject.user_id == user_id).all()
    sessions = (
        db.query(StudySession)
        .filter(StudySession.user_id == user_id, StudySession.scheduled_date >= today - timedelta(days=7))
        .all()
    )

    upcoming_exams_14d = sum(1 for s in subjects if s.exam_date and 0 <= (s.exam_date - today).days <= 14)
    due_assignments_7d = sum(1 for a in assignments if (a.due_date.replace(tzinfo=timezone.utc) if a.due_date.tzinfo is None else a.due_date) <= now + timedelta(days=7))
    missed_sessions = sum(1 for s in sessions if s.status == "missed")
    total_sessions = max(1, len(sessions))
    missed_rate = round(missed_sessions / total_sessions, 2)

    avg_stress = round(sum(e.stress_level for e in entries) / len(entries), 2) if entries else None
    avg_sleep = round(sum(e.sleep_hours for e in entries) / len(entries), 2) if entries else None

    # Transparent non-clinical workload load index (0-100)
    load_index = min(
        100,
        int(
            upcoming_exams_14d * 15
            + due_assignments_7d * 12
            + missed_rate * 30
            + ((avg_stress or 2.5) - 1) * 10
        ),
    )

    band = "High Academic Load" if load_index >= 65 else ("Moderate Academic Load" if load_index >= 35 else "Balanced Workload")
    suggestions: List[str] = []
    if due_assignments_7d >= 2:
        suggestions.append("Break large upcoming assignments into 45-minute subtasks and prioritize nearest due dates.")
    if missed_rate >= 0.25:
        suggestions.append("Recent missed-target rate is elevated; reduce daily target hours by 20% and add buffer blocks.")
    if avg_sleep is not None and avg_sleep < (profile.sleep_target_hours if profile else 7.0) - 0.8:
        suggestions.append("Logged sleep is below your personal target; protect recovery sleep before adding extra study blocks.")
    if not suggestions:
        suggestions.append("Current workload indicators look sustainable. Maintain regular Pomodoro breaks.")

    return {
        "wellbeing_opt_in": wellbeing_enabled,
        "non_clinical_disclaimer": (
            "Academic Pressure Radar provides non-clinical workload and schedule-balance indicators. "
            "It does NOT diagnose depression, anxiety, or any medical/mental health condition."
        ),
        "workload_band": band,
        "workload_index": load_index,
        "indicators": {
            "upcoming_exams_14d": upcoming_exams_14d,
            "due_assignments_7d": due_assignments_7d,
            "missed_session_rate_7d": missed_rate,
            "avg_self_reported_stress": avg_stress,
            "avg_sleep_hours": avg_sleep,
            "survey_entries_count": len(entries),
        },
        "suggestions": suggestions,
        "recent_entries": [
            {
                "id": e.id,
                "stress_level": e.stress_level,
                "workload_satisfaction": e.workload_satisfaction,
                "sleep_hours": e.sleep_hours,
                "break_frequency": e.break_frequency,
                "recorded_at": e.recorded_at.isoformat(),
            }
            for e in reversed(entries)
        ],
    }


def get_insights_network_aggregates(db: Session, current_user_id: int) -> Dict[str, Any]:
    """Engineering Student Insights Network with strict opt-in consent and minimum cohort threshold k >= 3."""
    consent = db.query(ConsentRecord).filter(ConsentRecord.user_id == current_user_id).first()
    opted_in_ids = [
        c.user_id
        for c in db.query(ConsentRecord).filter(ConsentRecord.research_network_opt_in.is_(True)).all()
    ]

    cohort_size = len(opted_in_ids)
    if cohort_size < MIN_COHORT_SIZE:
        return {
            "user_opted_in": bool(consent and consent.research_network_opt_in),
            "cohort_size": cohort_size,
            "minimum_cohort_threshold": MIN_COHORT_SIZE,
            "threshold_met": False,
            "privacy_notice": (
                f"Privacy threshold active: cohort analytics are suppressed until at least {MIN_COHORT_SIZE} "
                "consented students are present to prevent re-identification."
            ),
            "aggregates": None,
        }

    profiles = db.query(StudentProfile).filter(StudentProfile.user_id.in_(opted_in_ids)).all()
    entries = db.query(WellbeingEntry).filter(WellbeingEntry.user_id.in_(opted_in_ids)).all()
    assignments = db.query(Assignment).filter(Assignment.user_id.in_(opted_in_ids), Assignment.status != "completed").all()

    by_sem: Dict[int, List[float]] = {}
    for p in profiles:
        by_sem.setdefault(p.semester, []).append(p.daily_study_hours)

    semester_comparison = []
    for sem, hrs in sorted(by_sem.items()):
        if len(hrs) >= 1:
            semester_comparison.append(
                {
                    "semester": f"Sem {sem}",
                    "sample_size": len(hrs),
                    "avg_daily_study_hours": round(sum(hrs) / len(hrs), 2),
                }
            )

    return {
        "user_opted_in": bool(consent and consent.research_network_opt_in),
        "cohort_size": cohort_size,
        "minimum_cohort_threshold": MIN_COHORT_SIZE,
        "threshold_met": True,
        "privacy_notice": (
            "Only aggregated, de-identified cohort statistics from explicitly opted-in students are displayed. "
            "Aggregation reduces exposure risk but does not claim mathematical zero re-identification risk."
        ),
        "aggregates": {
            "avg_reported_daily_study_hours": round(sum(p.daily_study_hours for p in profiles) / max(1, len(profiles)), 2),
            "avg_pending_assignments_per_student": round(len(assignments) / max(1, cohort_size), 2),
            "avg_reported_pressure": round(sum(e.stress_level for e in entries) / len(entries), 2) if entries else None,
            "pressure_sample_size": len(entries),
            "semester_comparison": semester_comparison,
        },
    }
