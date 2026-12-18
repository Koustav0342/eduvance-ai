"""Counterfactual Academic Digital Twin & Academic Causal Lab."""
from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models.academics import Assignment, Subject, Topic
from app.models.user import StudentProfile


def simulate_digital_twin_scenario(
    db: Session,
    user_id: int,
    daily_study_hours: float = 4.0,
    horizon_days: int = 14,
    missed_days: int = 0,
    strategy: str = "balanced",  # balanced | hard_first | pyq_first | assignment_first
    extra_assignment_hours: float = 0.0,
    revise_twice: bool = False,
) -> Dict[str, Any]:
    """Run a counterfactual deterministic schedule simulation using the student's actual DB records."""
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    baseline_daily = profile.daily_study_hours if profile else 4.0

    subjects = {s.id: s for s in db.query(Subject).filter(Subject.user_id == user_id).all()}
    topics = db.query(Topic).filter(Topic.user_id == user_id).all()
    assignments = db.query(Assignment).filter(Assignment.user_id == user_id, Assignment.status != "completed").all()

    incomplete_topics = [t for t in topics if t.learning_status != "mastered"]
    rev_mult = 1.35 if revise_twice else 1.0

    def run_sim(hrs_per_day: float, miss_d: int, strat: str, extra_assign_h: float) -> Dict[str, Any]:
        effective_days = max(0, horizon_days - miss_d)
        # Apply 85% usable focus factor (15% reserved for breaks)
        total_capacity_h = round(effective_days * hrs_per_day * 0.85, 2)

        assign_hours = sum(a.estimated_hours for a in assignments) + extra_assign_h
        remaining_for_topics = max(0.0, total_capacity_h - assign_hours)

        ordered = list(incomplete_topics)
        if strat == "hard_first":
            ordered.sort(key=lambda t: (-t.difficulty, -t.pyq_importance_score))
        elif strat == "pyq_first":
            ordered.sort(key=lambda t: (-t.pyq_importance_score, -t.difficulty))
        elif strat == "assignment_first":
            ordered.sort(key=lambda t: (t.estimated_hours, -t.pyq_importance_score))
        else:
            ordered.sort(key=lambda t: (-(t.pyq_importance_score * 0.6 + (1 - t.mastery_prob) * 40), t.difficulty))

        covered = []
        unfinished = []
        used_h = 0.0
        for t in ordered:
            need = round(t.estimated_hours * rev_mult * (1.0 - min(0.6, t.mastery_prob * 0.5)), 2)
            if used_h + need <= remaining_for_topics:
                used_h += need
                covered.append({"id": t.id, "title": t.title, "hours": need, "pyq_score": t.pyq_importance_score})
            else:
                unfinished.append({"id": t.id, "title": t.title, "hours": need, "pyq_score": t.pyq_importance_score})

        total_topics = max(1, len(topics))
        already_mastered = len(topics) - len(incomplete_topics)
        projected_completion_pct = round(100.0 * (already_mastered + len(covered)) / total_topics, 1)

        # Conflict analysis against upcoming exams
        today = date.today()
        conflicts = []
        for s in subjects.values():
            if s.exam_date and 0 <= (s.exam_date - today).days <= horizon_days:
                subj_unfinished = [u for u in unfinished if any(t.id == u["id"] and t.subject_id == s.id for t in topics)]
                if subj_unfinished:
                    conflicts.append(
                        f"{s.code} ({s.name}) exam on {s.exam_date.isoformat()} has {len(subj_unfinished)} uncovered topic(s) under this scenario."
                    )

        overload_risk = "high" if hrs_per_day > 7.5 else ("moderate" if hrs_per_day > 5.5 else "sustainable")
        feasible = len(conflicts) == 0 and total_capacity_h >= assign_hours and overload_risk != "high"

        return {
            "effective_study_days": effective_days,
            "usable_capacity_hours": total_capacity_h,
            "assignment_hours_allocated": round(assign_hours, 2),
            "topic_hours_allocated": round(used_h, 2),
            "topics_covered_count": len(covered),
            "topics_unfinished_count": len(unfinished),
            "projected_syllabus_completion_pct": projected_completion_pct,
            "uncertainty_band_pct": [max(0.0, round(projected_completion_pct - 8.5, 1)), min(100.0, round(projected_completion_pct + 6.0, 1))],
            "conflicts": conflicts,
            "overload_risk": overload_risk,
            "feasible": feasible,
            "unfinished_sample": unfinished[:8],
        }

    baseline = run_sim(baseline_daily, 0, "balanced", 0.0)
    counterfactual = run_sim(daily_study_hours, missed_days, strategy, extra_assignment_hours)

    delta_pct = round(counterfactual["projected_syllabus_completion_pct"] - baseline["projected_syllabus_completion_pct"], 1)

    return {
        "is_simulation": True,
        "disclaimer": (
            "Counterfactual outcomes are simulated projections computed from your current syllabus, assignments, and estimated hours. "
            "They are NOT observed outcomes or guaranteed grades."
        ),
        "inputs": {
            "daily_study_hours": daily_study_hours,
            "horizon_days": horizon_days,
            "missed_days": missed_days,
            "strategy": strategy,
            "extra_assignment_hours": extra_assignment_hours,
            "revise_twice": revise_twice,
        },
        "baseline": baseline,
        "counterfactual": counterfactual,
        "comparison": {
            "completion_delta_pct": delta_pct,
            "capacity_delta_hours": round(counterfactual["usable_capacity_hours"] - baseline["usable_capacity_hours"], 2),
            "summary": (
                f"Projected syllabus completion shifts by {delta_pct:+.1f}% "
                f"({baseline['projected_syllabus_completion_pct']}% baseline vs {counterfactual['projected_syllabus_completion_pct']}% simulated)."
            ),
        },
    }


def analyze_causal_interventions(db: Session, user_id: int) -> Dict[str, Any]:
    """Academic Causal Lab: compare structured interventions with transparent causal assumptions."""
    interventions = [
        ("baseline_current", dict(daily_study_hours=4.0, missed_days=0, strategy="balanced")),
        ("add_two_hours_daily", dict(daily_study_hours=6.0, missed_days=0, strategy="balanced")),
        ("pyq_weighted_order", dict(daily_study_hours=4.0, missed_days=0, strategy="pyq_first")),
        ("hard_topics_first", dict(daily_study_hours=4.0, missed_days=0, strategy="hard_first")),
        ("miss_two_days_shock", dict(daily_study_hours=4.0, missed_days=2, strategy="balanced")),
    ]
    results = []
    for name, params in interventions:
        sim = simulate_digital_twin_scenario(db, user_id, horizon_days=14, **params)
        cf = sim["counterfactual"]
        results.append(
            {
                "intervention": name,
                "params": params,
                "projected_completion_pct": cf["projected_syllabus_completion_pct"],
                "feasible": cf["feasible"],
                "overload_risk": cf["overload_risk"],
                "conflict_count": len(cf["conflicts"]),
                "epistemic_status": "simulated_intervention",
            }
        )

    return {
        "causal_dag_nodes": [
            "Available Study Hours -> Topic Coverage",
            "Task Prioritization Order -> PYQ High-Yield Coverage",
            "Assignment Density -> Net Topic Capacity",
            "Excessive Daily Hours (>7.5h) -> Fatigue / Overload Risk",
            "Missed Sessions -> Schedule Compression & Conflict Risk",
        ],
        "epistemic_distinction": {
            "observed_associations": "Historical attendance, completed hours, and self-reported stress entries.",
            "simulated_interventions": "Deterministic capacity and constraint rollouts below.",
            "experimentally_verified_causal_effects": "None claimed without randomized longitudinal trials.",
        },
        "interventions": results,
    }
