"""Central Academic Intelligence Orchestrator with intent routing, evidence validation, and human approval gates."""
from __future__ import annotations

import asyncio
import json
import time
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.agents.base import AgentInput, AgentOutput
from app.agents.specialized import AGENT_REGISTRY
from app.core.events import event_broker
from app.models.intelligence import AgentExecution, AgentStepLog, Notification
from app.services.llm_provider import llm_service
from app.services.planner_engine import apply_recovery_proposals, generate_adaptive_study_plan


def detect_intent_and_agents(request_text: str, explicit_agents: Optional[List[str]] = None) -> tuple[str, List[str]]:
    if explicit_agents:
        valid = [a for a in explicit_agents if a in AGENT_REGISTRY]
        if valid:
            return "explicit_workflow", valid

    text = (request_text or "").lower()
    if any(k in text for k in ["2 night", "two night", "48 hour", "48-hour", "exam in two days", "rescue", "tomorrow exam"]):
        return "exam_rescue", ["academic_intelligence", "pyq_intelligence", "exam_rescue", "wellbeing_radar"]
    if any(k in text for k in ["miss", "missed", "recover", "behind", "reschedule", "didn't finish"]):
        return "autonomous_recovery", ["academic_intelligence", "assignment_manager", "autonomous_recovery"]
    if any(k in text for k in ["pyq", "question paper", "repeated question", "weightage", "important topic"]):
        return "pyq_intelligence", ["academic_intelligence", "pyq_intelligence", "cognitive_memory"]
    if any(k in text for k in ["paper", "research", "openalex", "arxiv", "doi", "literature", "experiment"]):
        return "research_intelligence", ["research_discovery", "research_understanding", "experiment_evaluator"]
    if any(k in text for k in ["explain", "derive", "flashcard", "mcq", "notes", "tutor", "concept"]):
        return "rag_tutoring", ["knowledge_graph", "rag_tutor", "cognitive_memory"]
    if any(k in text for k in ["attendance", "absent", "bunk", "75%"]):
        return "attendance_check", ["attendance_intelligence"]
    if any(k in text for k in ["stress", "overload", "pressure", "burnout", "sleep", "break"]):
        return "wellbeing_check", ["wellbeing_radar", "assignment_manager", "focus_manager"]

    # Default holistic academic planning orchestration
    return "holistic_academic_strategy", [
        "academic_intelligence",
        "pyq_intelligence",
        "assignment_manager",
        "study_planner",
        "wellbeing_radar",
    ]


def validate_evidence_grounding(outputs: List[AgentOutput]) -> Dict[str, Any]:
    """Evidence Validator checking that recommendations cite DB records, PYQs, or research metadata."""
    evidence_items: List[str] = []
    assumptions: List[str] = [
        "Study duration estimates depend on syllabus hour estimates unless calibrated by >= 15 logged sessions.",
        "Historical PYQ frequency reflects past examination emphasis and never guarantees future exam questions.",
    ]
    for out in outputs:
        if out.ok:
            evidence_items.extend(out.evidence)

    return {
        "validated": all(o.ok for o in outputs) and len(evidence_items) > 0,
        "evidence_count": len(evidence_items),
        "evidence": evidence_items,
        "assumptions": assumptions,
    }


async def run_orchestrator(
    db: Session,
    user_id: int,
    request_text: str,
    subject_id: Optional[int] = None,
    parameters: Optional[Dict[str, Any]] = None,
    explicit_agents: Optional[List[str]] = None,
) -> Dict[str, Any]:
    start = time.perf_counter()
    intent, selected_ids = detect_intent_and_agents(request_text, explicit_agents)

    execution = AgentExecution(
        user_id=user_id,
        request_text=request_text,
        intent=intent,
        status="running",
        selected_agents_json=json.dumps(selected_ids),
        plan_json=json.dumps({"intent": intent, "agents": selected_ids}),
    )
    db.add(execution)
    db.commit()
    db.refresh(execution)

    await event_broker.publish(
        user_id,
        "agent_execution_started",
        {"execution_id": execution.id, "intent": intent, "agents": selected_ids},
    )

    agent_input = AgentInput(
        user_id=user_id,
        request_text=request_text,
        subject_id=subject_id,
        parameters=parameters or {},
    )

    outputs: List[AgentOutput] = []
    for aid in selected_ids:
        agent = AGENT_REGISTRY[aid]
        out = await agent.run_safe(db, agent_input)
        outputs.append(out)

        step = AgentStepLog(
            execution_id=execution.id,
            agent_id=out.agent_id,
            agent_name=out.agent_name,
            status="completed" if out.ok else "failed",
            input_summary=request_text[:240],
            output_summary=out.summary[:500],
            tools_used_json=json.dumps(out.tools_used),
            evidence_json=json.dumps(out.evidence),
            duration_ms=out.duration_ms,
            error_message=out.error,
        )
        db.add(step)
        db.commit()

        await event_broker.publish(
            user_id,
            "agent_step_completed",
            {
                "execution_id": execution.id,
                "agent_id": out.agent_id,
                "agent_name": out.agent_name,
                "status": "completed" if out.ok else "failed",
                "summary": out.summary,
                "duration_ms": out.duration_ms,
            },
        )

    evidence_report = validate_evidence_grounding(outputs)
    approval_required = any(o.requires_approval for o in outputs)
    proposed_actions = [o.proposed_action for o in outputs if o.proposed_action]

    # Synthesize final explainable response (uses LLM if configured, else deterministic synthesis)
    deterministic_summary = "\n".join(f"• **{o.agent_name}**: {o.summary}" for o in outputs)
    tokens_used = 0
    final_narrative = deterministic_summary

    if llm_service.is_configured():
        llm_resp = await llm_service.generate(
            system_prompt=(
                "You are EDUVANCE AI's Central Orchestrator. Synthesize the verified agent outputs below into a concise, "
                "explainable academic action brief separating Evidence, Inference, and Recommendations. Never invent facts beyond the agent outputs."
            ),
            user_prompt=f"User Request: {request_text}\n\nAgent Outputs:\n{deterministic_summary}",
            temperature=0.2,
        )
        if llm_resp.ok:
            final_narrative = llm_resp.content
            tokens_used = llm_resp.total_tokens

    total_ms = int((time.perf_counter() - start) * 1000)
    result_payload = {
        "execution_id": execution.id,
        "intent": intent,
        "narrative": final_narrative,
        "evidence": evidence_report["evidence"],
        "assumptions": evidence_report["assumptions"],
        "proposed_actions": proposed_actions,
        "approval_required": approval_required,
        "agent_outputs": [o.model_dump() for o in outputs],
    }

    execution.status = "awaiting_approval" if approval_required else "completed"
    execution.approval_required = approval_required
    execution.result_json = json.dumps(result_payload)
    execution.total_tokens = tokens_used
    execution.execution_ms = total_ms
    db.commit()

    if approval_required:
        db.add(
            Notification(
                user_id=user_id,
                category="agent_approval",
                title="Agent Proposal Awaiting Your Approval",
                message=f"Orchestrator run #{execution.id} ({intent}) proposed schedule updates requiring confirmation.",
                severity="warning",
                action_url="/agents",
            )
        )
        db.commit()

    await event_broker.publish(
        user_id,
        "agent_execution_finished",
        {
            "execution_id": execution.id,
            "status": execution.status,
            "execution_ms": total_ms,
            "approval_required": approval_required,
        },
    )

    return {
        **result_payload,
        "status": execution.status,
        "execution_ms": total_ms,
        "total_tokens": tokens_used,
    }


def approve_execution_action(db: Session, user_id: int, execution_id: int, approve: bool) -> Dict[str, Any]:
    execution = (
        db.query(AgentExecution)
        .filter(AgentExecution.id == execution_id, AgentExecution.user_id == user_id)
        .first()
    )
    if not execution:
        raise ValueError("Agent execution not found.")

    execution.approved = approve
    applied_effects: List[str] = []

    if approve:
        result = json.loads(execution.result_json or "{}")
        for act in result.get("proposed_actions", []):
            atype = act.get("action_type")
            if atype == "generate_study_plan":
                plan = generate_adaptive_study_plan(db, user_id, horizon_days=int(act.get("horizon_days", 7)))
                applied_effects.append(f"Generated adaptive study plan #{plan['plan_id']} with {plan['sessions_count']} sessions.")
            elif atype == "apply_recovery_reschedule":
                cnt = apply_recovery_proposals(db, user_id, act.get("missed_session_ids", []))
                applied_effects.append(f"Rescheduled {cnt} missed study session(s) cleanly.")
        execution.status = "completed"
    else:
        execution.status = "rejected_by_user"
        applied_effects.append("Proposed schedule changes were declined by user; existing schedule preserved.")

    db.commit()
    return {
        "execution_id": execution.id,
        "approved": approve,
        "status": execution.status,
        "applied_effects": applied_effects,
    }
