"""Constraint-based Study Planner, 48-Hour Exam Rescue Engine, and Autonomous Recovery Engine."""
from __future__ import annotations

import json
import math
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.academics import Assignment, Subject, Topic, TopicPrerequisite
from app.models.planning import StudyPlan, StudySession
from app.models.user import StudentProfile


def _ensure_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _topic_priority_weight(topic: Topic, subject: Optional[Subject], today: date) -> float:
    days_to_exam = 45
    if subject and subject.exam_date:
        days_to_exam = max(1, (subject.exam_date - today).days)
    urgency = 30.0 / max(1, days_to_exam)
    pyq_boost = (topic.pyq_importance_score or 10.0) * 0.6
    gap = (1.0 - min(1.0, topic.mastery_prob)) * 35.0
    diff_bonus = topic.difficulty * 3.0
    status_mult = 1.2 if topic.learning_status in ("not_started", "needs_revision") else (0.9 if topic.learning_status == "learning" else 0.25)
    return round((urgency + pyq_boost + gap + diff_bonus) * status_mult, 2)


def _optimize_session_allocation(
    candidates: List[Dict[str, Any]],
    total_available_minutes: int,
    max_session_minutes: int = 90,
) -> List[Dict[str, Any]]:
    """Select and allocate high-utility topic/assignment blocks respecting capacity via OR-Tools CP-SAT."""
    if not candidates or total_available_minutes <= 0:
        return []

    try:
        from ortools.sat.python import cp_model

        model = cp_model.CpModel()
        x = [model.NewBoolVar(f"pick_{i}") for i in range(len(candidates))]
        durations = [int(max(30, min(max_session_minutes, c["minutes"]))) for c in candidates]
        utilities = [int(max(1, round(c["priority"] * 10))) for c in candidates]

        model.Add(sum(x[i] * durations[i] for i in range(len(candidates))) <= total_available_minutes)

        # Enforce prerequisite ordering preference by giving prerequisite pairs bonus or constraint if both picked
        id_to_idx = {c.get("topic_id"): i for i, c in enumerate(candidates) if c.get("topic_id")}
        for i, c in enumerate(candidates):
            for prereq_id in c.get("prereq_ids", []):
                if prereq_id in id_to_idx:
                    p_idx = id_to_idx[prereq_id]
                    if candidates[p_idx].get("incomplete"):
                        model.Add(x[i] <= x[p_idx])

        model.Maximize(sum(x[i] * utilities[i] for i in range(len(candidates))))
        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = 2.0
        status = solver.Solve(model)
        if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            chosen = [candidates[i] for i in range(len(candidates)) if solver.BooleanValue(x[i])]
            return chosen
    except Exception:
        pass

    # Deterministic greedy fallback sorted by utility per minute
    ordered = sorted(candidates, key=lambda c: c["priority"] / max(30, c["minutes"]), reverse=True)
    chosen = []
    used = 0
    for c in ordered:
        if used + c["minutes"] <= total_available_minutes:
            chosen.append(c)
            used += c["minutes"]
    return chosen


def generate_adaptive_study_plan(
    db: Session,
    user_id: int,
    horizon_days: int = 7,
    daily_hours_override: Optional[float] = None,
    plan_type: str = "weekly",
) -> Dict[str, Any]:
    """Generate and persist a feasible constraint-optimized study plan."""
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    daily_hours = daily_hours_override or (profile.daily_study_hours if profile else 4.0)
    daily_minutes = int(max(60, min(12 * 60, daily_hours * 60)))

    today = date.today()
    end_dt = today + timedelta(days=horizon_days - 1)

    subjects = {s.id: s for s in db.query(Subject).filter(Subject.user_id == user_id).all()}
    topics = db.query(Topic).filter(Topic.user_id == user_id).all()
    prereqs = db.query(TopicPrerequisite).filter(TopicPrerequisite.user_id == user_id).all()
    assignments = (
        db.query(Assignment)
        .filter(Assignment.user_id == user_id, Assignment.status != "completed")
        .order_by(Assignment.due_date.asc())
        .all()
    )

    prereq_map: Dict[int, List[int]] = {}
    for pr in prereqs:
        prereq_map.setdefault(pr.topic_id, []).append(pr.prerequisite_topic_id)

    topic_incomplete = {t.id: (t.learning_status in ("not_started", "learning", "needs_revision")) for t in topics}

    candidates: List[Dict[str, Any]] = []
    now_utc = datetime.now(timezone.utc)
    for a in assignments:
        days_left = max(0.5, (_ensure_utc(a.due_date) - now_utc).total_seconds() / 86400.0)
        if days_left <= horizon_days + 3:
            prio = round(140.0 / days_left + (25.0 if a.priority in ("high", "critical") else 10.0), 2)
            candidates.append(
                {
                    "kind": "assignment",
                    "assignment_id": a.id,
                    "subject_id": a.subject_id,
                    "topic_id": None,
                    "title": f"Assignment: {a.title}",
                    "minutes": int(min(120, max(45, a.estimated_hours * 60))),
                    "priority": prio,
                    "session_type": "assignment",
                    "incomplete": True,
                    "prereq_ids": [],
                    "explanation": f"Due in {days_left:.1f} days (priority: {a.priority}).",
                }
            )

    for t in topics:
        if t.learning_status == "mastered":
            continue
        subj = subjects.get(t.subject_id)
        prio = _topic_priority_weight(t, subj, today)
        stype = "revision" if t.learning_status in ("needs_revision", "completed") else "study"
        est_min = int(min(90, max(40, t.estimated_hours * 45)))
        candidates.append(
            {
                "kind": "topic",
                "assignment_id": None,
                "subject_id": t.subject_id,
                "topic_id": t.id,
                "title": f"{subj.code + ' — ' if subj else ''}{t.title}",
                "minutes": est_min,
                "priority": prio,
                "session_type": stype,
                "incomplete": topic_incomplete.get(t.id, True),
                "prereq_ids": prereq_map.get(t.id, []),
                "explanation": (
                    f"Priority {prio} (PYQ score {t.pyq_importance_score:.1f}, "
                    f"status: {t.learning_status}, mastery {t.mastery_prob * 100:.0f}%)."
                ),
            }
        )

    # Reserve 15% of daily capacity for breaks so schedules are never unrealistic
    study_budget_per_day = int(daily_minutes * 0.85)
    total_budget = study_budget_per_day * horizon_days
    chosen = _optimize_session_allocation(candidates, total_budget)

    # Archive previous active weekly/daily plans of same type
    db.query(StudyPlan).filter(
        StudyPlan.user_id == user_id,
        StudyPlan.plan_type == plan_type,
        StudyPlan.status == "active",
    ).update({"status": "archived"})

    plan = StudyPlan(
        user_id=user_id,
        title=f"Adaptive {horizon_days}-Day Engineering Plan",
        plan_type=plan_type,
        start_date=today,
        end_date=end_dt,
        status="active",
        metadata_json=json.dumps(
            {
                "daily_hours": daily_hours,
                "optimizer": "ortools_cpsat_with_prereq_constraints",
                "total_candidates": len(candidates),
                "scheduled_blocks": len(chosen),
            }
        ),
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)

    # Pack chosen items cleanly across days without exceeding daily budget
    chosen_sorted = sorted(chosen, key=lambda c: (0 if c["kind"] == "assignment" else 1, -c["priority"]))
    day_used = [0] * horizon_days
    start_hour_base = 17 if (profile and profile.preferred_study_time == "evening") else (7 if (profile and profile.preferred_study_time == "morning") else 14)

    created_sessions: List[StudySession] = []
    for item in chosen_sorted:
        placed = False
        for d_idx in range(horizon_days):
            if day_used[d_idx] + item["minutes"] <= study_budget_per_day:
                sched_dt = today + timedelta(days=d_idx)
                offset_min = day_used[d_idx]
                s_min_total = start_hour_base * 60 + offset_min
                e_min_total = s_min_total + item["minutes"]
                start_str = f"{(s_min_total // 60) % 24:02d}:{s_min_total % 60:02d}"
                end_str = f"{(e_min_total // 60) % 24:02d}:{e_min_total % 60:02d}"
                sess = StudySession(
                    plan_id=plan.id,
                    user_id=user_id,
                    subject_id=item["subject_id"],
                    topic_id=item["topic_id"],
                    assignment_id=item["assignment_id"],
                    title=item["title"][:220],
                    session_type=item["session_type"],
                    scheduled_date=sched_dt,
                    start_time=start_str,
                    end_time=end_str,
                    duration_minutes=item["minutes"],
                    status="planned",
                    explanation=item["explanation"],
                )
                db.add(sess)
                created_sessions.append(sess)
                # Include 10-minute recovery gap
                day_used[d_idx] += item["minutes"] + 10
                placed = True
                break
        if not placed:
            continue

    db.commit()
    for s in created_sessions:
        db.refresh(s)

    return {
        "plan_id": plan.id,
        "title": plan.title,
        "start_date": plan.start_date.isoformat(),
        "end_date": plan.end_date.isoformat(),
        "daily_hours": daily_hours,
        "sessions_count": len(created_sessions),
        "unscheduled_count": max(0, len(candidates) - len(created_sessions)),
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
                "explanation": s.explanation,
            }
            for s in created_sessions
        ],
    }


def generate_two_night_exam_rescue(
    db: Session,
    user_id: int,
    subject_id: int,
    exam_datetime: datetime,
    available_hours: float,
    sleep_hours_per_night: float = 6.5,
    weak_topic_ids: Optional[List[int]] = None,
    strategy: str = "balanced",  # balanced | high_priority | recovery
) -> Dict[str, Any]:
    """48-Hour / 2-Night Exam Rescue Engine with P1/P2/P3 tiers and honest feasibility disclaimers."""
    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == user_id).first()
    if not subj:
        raise ValueError("Subject not found for user.")

    topics = db.query(Topic).filter(Topic.subject_id == subject_id, Topic.user_id == user_id).all()
    weak_set = set(weak_topic_ids or [])

    remaining = [t for t in topics if t.learning_status != "mastered"]
    completed = [t for t in topics if t.learning_status in ("completed", "mastered")]

    # Score remaining topics into P1, P2, P3
    scored: List[tuple[float, Topic]] = []
    for t in remaining:
        weak_boost = 20.0 if (t.id in weak_set or t.learning_status == "needs_revision") else 0.0
        score = (t.pyq_importance_score or 15.0) + weak_boost + (4 - t.difficulty) * 2.5
        scored.append((score, t))
    scored.sort(key=lambda x: x[0], reverse=True)

    p1: List[Topic] = []
    p2: List[Topic] = []
    p3: List[Topic] = []
    for idx, (sc, t) in enumerate(scored):
        if idx < max(1, math.ceil(len(scored) * 0.4)) or sc >= 45:
            p1.append(t)
        elif idx < max(2, math.ceil(len(scored) * 0.75)):
            p2.append(t)
        else:
            p3.append(t)

    # Budget hours across Night 1 (35%), Day 2 (40%), Night 2 (25%)
    usable_hours = max(4.0, min(36.0, available_hours))
    n1_hrs = round(usable_hours * 0.35, 1)
    d2_hrs = round(usable_hours * 0.40, 1)
    n2_hrs = round(usable_hours - n1_hrs - d2_hrs, 1)

    if strategy == "high_priority":
        focus_pool = p1 + p2[:2]
        excluded = p2[2:] + p3
        rationale = "High-Priority strategy concentrates almost exclusively on P1 historical-weightage topics and core prerequisites."
    elif strategy == "recovery":
        focus_pool = p1[: max(2, math.ceil(len(p1) * 0.75))]
        excluded = p1[len(focus_pool) :] + p2 + p3
        rationale = "Recovery strategy narrows scope to high-yield fundamentals, standard derivations, and formula recall to maximize survival when behind."
    else:
        focus_pool = p1 + p2
        excluded = p3
        rationale = "Balanced strategy covers P1 core topics in Night 1, P2 breadth + numerical practice in Day 2, and full active-recall revision in Night 2."

    def build_blocks(pool: List[Topic], budget_h: float, phase_label: str) -> List[Dict[str, Any]]:
        blocks = []
        used_m = 0
        budget_m = int(budget_h * 60)
        for t in pool:
            dur = 50 if t in p1 else 35
            if used_m + dur > budget_m:
                break
            blocks.append(
                {
                    "phase": phase_label,
                    "topic_id": t.id,
                    "topic_title": t.title,
                    "priority_tier": "P1" if t in p1 else ("P2" if t in p2 else "P3"),
                    "duration_minutes": dur,
                    "pyq_importance": t.pyq_importance_score,
                    "activity": "Core derivation + 2 PYQs" if t in p1 else "Concept summary + key formulas",
                }
            )
            used_m += dur + 10
        return blocks

    n1_blocks = build_blocks(focus_pool, n1_hrs, "Night 1: High-Yield Foundation")
    remaining_for_d2 = [t for t in focus_pool if t.id not in {b["topic_id"] for b in n1_blocks}] or focus_pool[:3]
    d2_blocks = build_blocks(remaining_for_d2, d2_hrs, "Day 2: Practice & Problem Solving")
    n2_blocks = [
        {
            "phase": "Night 2: Final Recall & Formula Lock-In",
            "topic_id": t.id,
            "topic_title": t.title,
            "priority_tier": "P1" if t in p1 else "P2",
            "duration_minutes": 25,
            "pyq_importance": t.pyq_importance_score,
            "activity": "Closed-book formula recall + definition check (no heavy new topics)",
        }
        for t in (p1[:4] if p1 else completed[:3])
    ]

    est_required_hours = sum(t.estimated_hours for t in remaining)
    feasibility_ratio = round(usable_hours / max(1.0, est_required_hours), 2)
    feasibility_warning = (
        f"Available time ({usable_hours}h) covers ~{min(100, int(feasibility_ratio * 100))}% of estimated remaining workload ({est_required_hours:.1f}h). "
        f"{len(excluded)} lower-priority topic(s) were intentionally deferred to avoid cognitive overload."
        if feasibility_ratio < 0.85
        else "Available preparation window is feasible for planned P1/P2 coverage with scheduled sleep recovery."
    )

    return {
        "subject": {"id": subj.id, "code": subj.code, "name": subj.name},
        "exam_datetime": exam_datetime.isoformat(),
        "strategy": strategy,
        "strategy_rationale": rationale,
        "available_hours": usable_hours,
        "sleep_recommendation": f"Protect {sleep_hours_per_night}h sleep per night; memory consolidation drops sharply under sleep deprivation.",
        "feasibility_warning": feasibility_warning,
        "disclaimer": "2-Night Exam Rescue provides structured triage based on your syllabus and historical PYQs. It does NOT guarantee full syllabus completion or specific examination scores.",
        "tiers": {
            "P1": [{"id": t.id, "title": t.title, "pyq_score": t.pyq_importance_score} for t in p1],
            "P2": [{"id": t.id, "title": t.title, "pyq_score": t.pyq_importance_score} for t in p2],
            "P3": [{"id": t.id, "title": t.title, "pyq_score": t.pyq_importance_score} for t in p3],
        },
        "excluded_topics": [
            {
                "id": t.id,
                "title": t.title,
                "reason": "Lower historical PYQ frequency or lower time-to-marks return within the 48-hour window.",
            }
            for t in excluded
        ],
        "schedules": {
            "night_1": {"hours": n1_hrs, "blocks": n1_blocks},
            "day_2": {"hours": d2_hrs, "blocks": d2_blocks},
            "night_2": {"hours": n2_hrs, "blocks": n2_blocks},
        },
        "formula_revision_checklist": [
            f"Verify standard definitions, units, and boundary conditions for: {t.title}"
            for t in (p1[:6] or remaining[:4])
        ],
    }


def evaluate_end_of_day_recovery(db: Session, user_id: int) -> Dict[str, Any]:
    """Autonomous Review & Recovery Agent analysis of missed sessions + proposed recovery plan."""
    today = date.today()
    sessions = (
        db.query(StudySession)
        .filter(StudySession.user_id == user_id, StudySession.scheduled_date <= today)
        .order_by(StudySession.scheduled_date.desc())
        .limit(30)
        .all()
    )
    planned_min = sum(s.duration_minutes for s in sessions)
    actual_min = sum(s.actual_minutes for s in sessions if s.status == "completed")
    missed = [s for s in sessions if s.status == "missed" or (s.scheduled_date < today and s.status == "planned")]

    upcoming_assignments = (
        db.query(Assignment)
        .filter(Assignment.user_id == user_id, Assignment.status != "completed")
        .order_by(Assignment.due_date.asc())
        .limit(5)
        .all()
    )

    proposals = []
    tomorrow = today + timedelta(days=1)
    for idx, m in enumerate(missed[:4]):
        proposals.append(
            {
                "missed_session_id": m.id,
                "title": m.title,
                "original_date": m.scheduled_date.isoformat(),
                "recommended_date": (tomorrow + timedelta(days=idx // 2)).isoformat(),
                "recommended_slot": "08:00-09:30" if idx % 2 == 0 else "18:30-20:00",
                "duration_minutes": min(90, m.duration_minutes),
                "reason": "Rescheduled into tomorrow's morning/evening recovery slot without violating daily study limits.",
            }
        )

    summary = (
        f"Completed {actual_min / 60:.1f}h out of {planned_min / 60:.1f}h planned across recent sessions. "
        f"Detected {len(missed)} missed/incomplete session(s) and {len(upcoming_assignments)} pending assignment(s)."
    )
    if upcoming_assignments and missed:
        top_a = upcoming_assignments[0]
        summary += f" Priority alert: '{top_a.title}' is due {top_a.due_date.strftime('%Y-%m-%d')}. Recommend prioritizing it tonight and shifting '{missed[0].title}' to tomorrow morning."

    return {
        "requires_user_approval": len(proposals) > 0,
        "planned_hours": round(planned_min / 60.0, 2),
        "actual_hours": round(actual_min / 60.0, 2),
        "missed_count": len(missed),
        "pending_assignments_count": len(upcoming_assignments),
        "summary": summary,
        "proposed_changes": proposals,
    }


def apply_recovery_proposals(db: Session, user_id: int, missed_session_ids: List[int]) -> int:
    """Apply user-approved recovery rescheduling in PostgreSQL/SQLite."""
    tomorrow = date.today() + timedelta(days=1)
    updated = 0
    for idx, sid in enumerate(missed_session_ids):
        sess = db.query(StudySession).filter(StudySession.id == sid, StudySession.user_id == user_id).first()
        if sess:
            sess.scheduled_date = tomorrow + timedelta(days=idx // 2)
            sess.status = "planned"
            sess.start_time = "08:00" if idx % 2 == 0 else "18:30"
            sess.notes = (sess.notes + " [Recovered with user approval]").strip()
            updated += 1
    db.commit()
    return updated
