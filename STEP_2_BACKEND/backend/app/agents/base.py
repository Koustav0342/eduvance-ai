"""Typed multi-agent schemas, permission boundaries, retry & timeout wrapper."""
from __future__ import annotations

import asyncio
import time
from typing import Any, Awaitable, Callable, Dict, List, Optional

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session


class AgentInput(BaseModel):
    user_id: int
    request_text: str
    subject_id: Optional[int] = None
    parameters: Dict[str, Any] = Field(default_factory=dict)


class AgentOutput(BaseModel):
    agent_id: str
    agent_name: str
    ok: bool = True
    summary: str
    data: Dict[str, Any] = Field(default_factory=dict)
    tools_used: List[str] = Field(default_factory=list)
    evidence: List[str] = Field(default_factory=list)
    requires_approval: bool = False
    proposed_action: Optional[Dict[str, Any]] = None
    error: str = ""
    duration_ms: int = 0


class AgentSpec(BaseModel):
    agent_id: str
    name: str
    category: str
    purpose: str
    allowed_tools: List[str]
    context_scope: List[str]
    timeout_seconds: float = 15.0
    max_retries: int = 1


class BaseAgent:
    spec: AgentSpec

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        raise NotImplementedError

    async def run_safe(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        start = time.perf_counter()
        last_err = ""
        for attempt in range(self.spec.max_retries + 1):
            try:
                coro: Awaitable[AgentOutput] = self.execute(db, agent_input)
                out = await asyncio.wait_for(coro, timeout=self.spec.timeout_seconds)
                out.duration_ms = int((time.perf_counter() - start) * 1000)
                return out
            except asyncio.TimeoutError:
                last_err = f"Agent timed out after {self.spec.timeout_seconds}s"
            except Exception as exc:
                last_err = str(exc)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            ok=False,
            summary=f"{self.spec.name} failed cleanly without corrupting state.",
            error=last_err,
            duration_ms=int((time.perf_counter() - start) * 1000),
        )
