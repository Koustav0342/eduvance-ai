"""Multi-Agent Orchestrator, Registry, Execution History, Human Approval Gates, and Background Jobs."""
from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agents.orchestrator import approve_execution_action, run_orchestrator
from app.agents.specialized import AGENT_REGISTRY
from app.api.deps import get_current_user, record_audit
from app.core.database import get_db
from app.models.intelligence import AgentExecution, AgentStepLog, BackgroundJob
from app.models.user import User
from app.services.llm_provider import llm_service

router = APIRouter(prefix="/api/agents", tags=["Multi-Agent Orchestrator"])


class OrchestrateRequest(BaseModel):
    request_text: str = Field(min_length=3, max_length=2000)
    subject_id: Optional[int] = None
    explicit_agents: Optional[List[str]] = None
    parameters: Dict[str, Any] = Field(default_factory=dict)


class ApprovalRequest(BaseModel):
    approve: bool


@router.get("/registry")
def get_agent_registry(current_user: User = Depends(get_current_user)):
    return {
        "total_agents": len(AGENT_REGISTRY),
        "agents": [agent.spec.model_dump() for agent in AGENT_REGISTRY.values()],
    }


@router.get("/llm-status")
def get_llm_status(current_user: User = Depends(get_current_user)):
    return llm_service.status()


@router.post("/orchestrate")
async def orchestrate_task(
    payload: OrchestrateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    res = await run_orchestrator(
        db,
        current_user.id,
        request_text=payload.request_text,
        subject_id=payload.subject_id,
        parameters=payload.parameters,
        explicit_agents=payload.explicit_agents,
    )
    record_audit(db, current_user.id, "agent_orchestrated", "agent_execution", str(res["execution_id"]), {"intent": res["intent"]})
    return res


@router.post("/executions/{execution_id}/approve")
def decide_execution_approval(
    execution_id: int,
    payload: ApprovalRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        res = approve_execution_action(db, current_user.id, execution_id, payload.approve)
        record_audit(db, current_user.id, "agent_approval_decision", "agent_execution", str(execution_id), {"approved": payload.approve})
        return res
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/executions")
def list_executions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    execs = (
        db.query(AgentExecution)
        .filter(AgentExecution.user_id == current_user.id)
        .order_by(AgentExecution.created_at.desc())
        .limit(25)
        .all()
    )
    out = []
    for ex in execs:
        steps = (
            db.query(AgentStepLog)
            .filter(AgentStepLog.execution_id == ex.id)
            .order_by(AgentStepLog.id.asc())
            .all()
        )
        out.append(
            {
                "id": ex.id,
                "request_text": ex.request_text,
                "intent": ex.intent,
                "status": ex.status,
                "selected_agents": json.loads(ex.selected_agents_json or "[]"),
                "approval_required": ex.approval_required,
                "approved": ex.approved,
                "total_tokens": ex.total_tokens,
                "execution_ms": ex.execution_ms,
                "created_at": ex.created_at.isoformat(),
                "result": json.loads(ex.result_json or "{}"),
                "steps": [
                    {
                        "id": st.id,
                        "agent_id": st.agent_id,
                        "agent_name": st.agent_name,
                        "status": st.status,
                        "input_summary": st.input_summary,
                        "output_summary": st.output_summary,
                        "tools_used": json.loads(st.tools_used_json or "[]"),
                        "evidence": json.loads(st.evidence_json or "[]"),
                        "duration_ms": st.duration_ms,
                        "error_message": st.error_message,
                    }
                    for st in steps
                ],
            }
        )
    return out


@router.get("/jobs")
def list_background_jobs(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    jobs = (
        db.query(BackgroundJob)
        .filter(BackgroundJob.user_id == current_user.id)
        .order_by(BackgroundJob.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id": j.id,
            "job_type": j.job_type,
            "status": j.status,
            "progress_pct": j.progress_pct,
            "stage": j.stage,
            "error_message": j.error_message,
            "created_at": j.created_at.isoformat(),
        }
        for j in jobs
    ]
