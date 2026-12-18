"""Cognitive Memory Engine: SM-2 Adaptive Spaced Repetition + Bayesian Knowledge Tracing (BKT)."""
from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models.academics import Subject, Topic
from app.models.intelligence import KnowledgeInteraction


# Calibrated standard BKT parameters (transparently documented)
BKT_PARAMS = {
    "p_init": 0.20,
    "p_learn": 0.22,
    "p_guess": 0.20,
    "p_slip": 0.12,
}


def update_bkt_mastery(prior_p: float, is_correct: bool) -> float:
    """Apply one Bayesian Knowledge Tracing update step with bounded uncertainty."""
    p_l = max(0.02, min(0.98, prior_p))
    p_g = BKT_PARAMS["p_guess"]
    p_s = BKT_PARAMS["p_slip"]
    p_t = BKT_PARAMS["p_learn"]

    if is_correct:
        num = p_l * (1.0 - p_s)
        den = num + (1.0 - p_l) * p_g
    else:
        num = p_l * p_s
        den = num + (1.0 - p_l) * (1.0 - p_g)

    posterior = num / max(1e-9, den)
    updated = posterior + (1.0 - posterior) * p_t
    # Never claim 100% mastery from few interactions; cap at 0.96
    return round(max(0.05, min(0.96, updated)), 4)


def sm2_next_interval(
    quality: int,  # 0..5
    repetition_count: int,
    interval_days: int,
    ease_factor: float,
) -> tuple[int, int, float]:
    """SM-2 adaptive interval calculation."""
    q = max(0, min(5, quality))
    if q < 3:
        new_rep = 0
        new_interval = 1
    else:
        if repetition_count == 0:
            new_interval = 1
        elif repetition_count == 1:
            new_interval = 6
        else:
            new_interval = max(1, round(interval_days * ease_factor))
        new_rep = repetition_count + 1

    new_ef = ease_factor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    new_ef = round(max(1.3, min(2.8, new_ef)), 3)
    return new_rep, new_interval, new_ef


def record_recall_interaction(
    db: Session,
    user_id: int,
    topic_id: int,
    is_correct: bool,
    confidence_reported: int = 3,
    response_time_sec: float = 25.0,
) -> Dict[str, Any]:
    """Record a retrieval practice attempt and update both BKT mastery & SM-2 schedule."""
    topic = db.query(Topic).filter(Topic.id == topic_id, Topic.user_id == user_id).first()
    if not topic:
        raise ValueError("Topic not found.")

    interaction = KnowledgeInteraction(
        user_id=user_id,
        topic_id=topic_id,
        is_correct=is_correct,
        response_time_sec=response_time_sec,
        confidence_reported=max(1, min(5, confidence_reported)),
    )
    db.add(interaction)

    prior = topic.mastery_prob
    new_mastery = update_bkt_mastery(prior, is_correct)
    topic.mastery_prob = new_mastery

    # Map correctness + confidence to SM-2 quality (0-5)
    quality = (4 if confidence_reported >= 4 else 3) if is_correct else (2 if confidence_reported >= 3 else 1)
    rep, interval, ef = sm2_next_interval(quality, topic.repetition_count, topic.interval_days, topic.ease_factor)

    now = datetime.now(timezone.utc)
    topic.repetition_count = rep
    topic.interval_days = interval
    topic.ease_factor = ef
    topic.last_revised_at = now
    topic.next_revision_at = now + timedelta(days=interval)

    # Require >= 3 total interactions before declaring mastered (never from 1 question)
    total_attempts = db.query(KnowledgeInteraction).filter(
        KnowledgeInteraction.user_id == user_id, KnowledgeInteraction.topic_id == topic_id
    ).count() + 1
    if new_mastery >= 0.85 and total_attempts >= 3:
        topic.learning_status = "mastered"
    elif not is_correct:
        topic.learning_status = "needs_revision"
    elif topic.learning_status == "not_started":
        topic.learning_status = "learning"

    db.commit()
    db.refresh(topic)

    return {
        "topic_id": topic.id,
        "topic_title": topic.title,
        "prior_mastery": round(prior, 3),
        "updated_mastery": round(new_mastery, 3),
        "total_attempts": total_attempts,
        "mastery_note": (
            "Preliminary estimate — requires at least 3 retrieval attempts across time before mastery confirmation."
            if total_attempts < 3
            else "BKT estimate calibrated across multiple retrieval attempts."
        ),
        "next_revision_at": topic.next_revision_at.isoformat(),
        "interval_days": interval,
        "ease_factor": ef,
        "learning_status": topic.learning_status,
    }


def get_cognitive_dashboard(db: Session, user_id: int) -> Dict[str, Any]:
    """Return today's revision queue, overdue items, retention heuristics, and BKT knowledge states."""
    now = datetime.now(timezone.utc)
    topics = db.query(Topic).filter(Topic.user_id == user_id).all()
    subjects = {s.id: s for s in db.query(Subject).filter(Subject.user_id == user_id).all()}
    interactions = db.query(KnowledgeInteraction).filter(KnowledgeInteraction.user_id == user_id).all()

    attempts_by_topic: Dict[int, int] = {}
    correct_by_topic: Dict[int, int] = {}
    for inter in interactions:
        attempts_by_topic[inter.topic_id] = attempts_by_topic.get(inter.topic_id, 0) + 1
        if inter.is_correct:
            correct_by_topic[inter.topic_id] = correct_by_topic.get(inter.topic_id, 0) + 1

    due_today: List[Dict[str, Any]] = []
    overdue: List[Dict[str, Any]] = []
    upcoming: List[Dict[str, Any]] = []
    weak_concepts: List[Dict[str, Any]] = []
    strong_concepts: List[Dict[str, Any]] = []
    uncertain_concepts: List[Dict[str, Any]] = []

    for t in topics:
        subj = subjects.get(t.subject_id)
        subj_label = f"{subj.code}: {subj.name}" if subj else "Subject"
        attempts = attempts_by_topic.get(t.id, 0)

        # Transparent retention proxy using exponential decay since last revision (explicitly labelled as heuristic)
        days_since = (
            max(0.0, (now - t.last_revised_at.replace(tzinfo=timezone.utc)).total_seconds() / 86400.0)
            if t.last_revised_at
            else 7.0
        )
        stability = max(1.0, float(t.interval_days) * (t.ease_factor / 2.0))
        retention_proxy = round(math.exp(-days_since / stability), 3)

        item = {
            "topic_id": t.id,
            "topic_title": t.title,
            "subject": subj_label,
            "learning_status": t.learning_status,
            "mastery_prob": round(t.mastery_prob, 3),
            "attempts": attempts,
            "retention_proxy": retention_proxy,
            "interval_days": t.interval_days,
            "next_revision_at": t.next_revision_at.isoformat() if t.next_revision_at else None,
            "pyq_importance": t.pyq_importance_score,
        }

        if attempts < 2:
            uncertain_concepts.append({**item, "reason": "Fewer than 2 recorded retrieval attempts."})
        elif t.mastery_prob >= 0.78:
            strong_concepts.append(item)
        else:
            weak_concepts.append(item)

        if t.next_revision_at:
            nr = t.next_revision_at if t.next_revision_at.tzinfo else t.next_revision_at.replace(tzinfo=timezone.utc)
            if nr < now - timedelta(hours=12):
                overdue.append({**item, "explanation": f"Scheduled {nr.strftime('%Y-%m-%d')}; retention proxy dropped to {retention_proxy:.0%}."})
            elif nr <= now + timedelta(days=1):
                due_today.append({**item, "explanation": f"Due within 24h (SM-2 interval {t.interval_days}d)."})
            else:
                upcoming.append(item)
        elif t.learning_status in ("learning", "needs_revision"):
            due_today.append({**item, "explanation": "Needs initial retrieval check to establish SM-2 interval."})

    due_today.sort(key=lambda x: (-x["pyq_importance"], x["retention_proxy"]))
    overdue.sort(key=lambda x: x["retention_proxy"])

    return {
        "bkt_parameters": BKT_PARAMS,
        "methodology_note": (
            "Mastery probabilities use Bayesian Knowledge Tracing (BKT). Retention estimates use an SM-2 exponential decay proxy "
            "and do NOT directly measure biological memory."
        ),
        "summary": {
            "total_topics": len(topics),
            "due_today_count": len(due_today),
            "overdue_count": len(overdue),
            "weak_count": len(weak_concepts),
            "strong_count": len(strong_concepts),
            "uncertain_count": len(uncertain_concepts),
            "total_interactions": len(interactions),
        },
        "due_today": due_today[:15],
        "overdue": overdue[:15],
        "upcoming": upcoming[:15],
        "weak_concepts": weak_concepts[:10],
        "strong_concepts": strong_concepts[:10],
        "uncertain_concepts": uncertain_concepts[:10],
    }
