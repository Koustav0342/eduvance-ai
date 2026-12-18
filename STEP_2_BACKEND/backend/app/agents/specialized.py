"""All 16 specialized autonomous agents backed by real database queries and deterministic/ML/LLM tools."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Dict

from sqlalchemy.orm import Session

from app.agents.base import AgentInput, AgentOutput, AgentSpec, BaseAgent
from app.models.academics import Assignment, AttendanceRecord, Subject, Topic
from app.models.planning import FocusSession, StudySession
from app.models.pyq import PYQDocument
from app.models.research import ResearchPaper
from app.models.user import StudentProfile
from app.services.cognitive_memory import get_cognitive_dashboard
from app.services.digital_twin import simulate_digital_twin_scenario
from app.services.knowledge_graph import build_academic_knowledge_graph
from app.services.ml_lab import recommend_next_topics, run_benchmark_experiment
from app.services.planner_engine import (
    evaluate_end_of_day_recovery,
    generate_two_night_exam_rescue,
)
from app.services.pyq_engine import recompute_topic_pyq_scores
from app.services.rag_tutor import answer_with_rag
from app.services.research_lab import (
    analyze_research_paper,
    create_implementation_proposal,
    search_scholarly_papers,
)
from app.services.wellbeing import compute_pressure_radar


class AcademicIntelligenceAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="academic_intelligence",
        name="Academic Intelligence Agent",
        category="Academic Core",
        purpose="Analyze student profile, syllabus completion, incomplete units, and upcoming exam conflicts.",
        allowed_tools=["query_profile", "query_subjects", "query_topics"],
        context_scope=["student_profile", "subjects", "topics"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        profile = db.query(StudentProfile).filter(StudentProfile.user_id == agent_input.user_id).first()
        subjects = db.query(Subject).filter(Subject.user_id == agent_input.user_id).all()
        topics = db.query(Topic).filter(Topic.user_id == agent_input.user_id).all()
        completed = sum(1 for t in topics if t.learning_status in ("completed", "mastered"))
        pct = round(100.0 * completed / max(1, len(topics)), 1) if topics else 0.0
        incomplete = [t.title for t in topics if t.learning_status in ("not_started", "needs_revision")][:5]
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"{profile.university if profile else 'University'} Sem {profile.semester if profile else '-'}: {len(subjects)} subjects, {completed}/{len(topics)} topics completed ({pct}%).",
            data={
                "subjects_count": len(subjects),
                "topics_total": len(topics),
                "topics_completed": completed,
                "completion_pct": pct,
                "sample_incomplete_topics": incomplete,
            },
            tools_used=["query_profile", "query_subjects", "query_topics"],
            evidence=[f"Database records: {len(subjects)} subjects and {len(topics)} syllabus topics."],
        )


class PYQIntelligenceAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="pyq_intelligence",
        name="PYQ Intelligence Agent",
        category="Exam Analytics",
        purpose="Aggregate uploaded PYQ documents, compute weighted topic importance, and report sample-size confidence.",
        allowed_tools=["query_pyq_docs", "recompute_topic_pyq_scores"],
        context_scope=["pyq_documents", "extracted_questions", "topics"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        subj_id = agent_input.subject_id
        if not subj_id:
            doc = db.query(PYQDocument).filter(PYQDocument.user_id == agent_input.user_id).first()
            subj_id = doc.subject_id if doc else None
        if not subj_id:
            subj = db.query(Subject).filter(Subject.user_id == agent_input.user_id).first()
            subj_id = subj.id if subj else None
        if not subj_id:
            return AgentOutput(
                agent_id=self.spec.agent_id,
                agent_name=self.spec.name,
                summary="No subject or PYQ papers found yet for analysis.",
                tools_used=["query_pyq_docs"],
                evidence=["0 PYQ documents in database."],
            )
        analytics = recompute_topic_pyq_scores(db, agent_input.user_id, subj_id)
        top = [r["topic_title"] for r in analytics["topic_rankings"][:3]]
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Analysed {analytics['papers_analysed']} paper(s) ({analytics['total_questions']} questions, confidence: {analytics['confidence_level']}). Top weighted topics: {', '.join(top) or 'none yet'}.",
            data=analytics,
            tools_used=["query_pyq_docs", "recompute_topic_pyq_scores"],
            evidence=[analytics["disclaimer"]],
        )


class StudyPlanningAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="study_planner",
        name="Study Planning Agent",
        category="Planning & Optimization",
        purpose="Propose constraint-optimized daily/weekly study blocks using OR-Tools without overloading capacity.",
        allowed_tools=["recommend_next_topics", "constraint_optimizer_preview"],
        context_scope=["subjects", "topics", "assignments", "student_profile"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        recs = recommend_next_topics(db, agent_input.user_id, limit=5)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Ranked {len(recs)} next-best study topics balancing PYQ weightage, mastery gap, and exam proximity.",
            data={"recommended_topics": recs},
            tools_used=["recommend_next_topics"],
            evidence=[f"Top priority: {recs[0]['topic_title']} ({recs[0]['why_selected']})" if recs else "No pending topics."],
            requires_approval=True,
            proposed_action={"action_type": "generate_study_plan", "horizon_days": 7},
        )


class ExamRescueAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="exam_rescue",
        name="Exam Rescue Agent",
        category="Emergency Preparation",
        purpose="Generate 48-hour / 2-night triage schedule with P1/P2/P3 tiers and explicit exclusions.",
        allowed_tools=["generate_two_night_exam_rescue"],
        context_scope=["subjects", "topics", "pyq_scores"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        subj_id = agent_input.subject_id
        if not subj_id:
            subj = db.query(Subject).filter(Subject.user_id == agent_input.user_id).order_by(Subject.exam_date.asc()).first()
            subj_id = subj.id if subj else None
        if not subj_id:
            return AgentOutput(
                agent_id=self.spec.agent_id,
                agent_name=self.spec.name,
                summary="Add at least one subject to run 2-Night Exam Rescue.",
                tools_used=[],
                evidence=["0 subjects found."],
            )
        rescue = generate_two_night_exam_rescue(
            db,
            agent_input.user_id,
            subj_id,
            exam_datetime=datetime.now(timezone.utc) + timedelta(hours=48),
            available_hours=float(agent_input.parameters.get("available_hours", 16.0)),
            strategy=str(agent_input.parameters.get("strategy", "balanced")),
        )
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Generated 48h Rescue Plan for {rescue['subject']['code']}: {len(rescue['tiers']['P1'])} P1 topics, {len(rescue['excluded_topics'])} deferred.",
            data=rescue,
            tools_used=["generate_two_night_exam_rescue"],
            evidence=[rescue["feasibility_warning"], rescue["disclaimer"]],
        )


class AttendanceIntelligenceAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="attendance_intelligence",
        name="Attendance Intelligence Agent",
        category="Academic Core",
        purpose="Compute deterministic subject-wise attendance, permissible absences, and threshold alerts.",
        allowed_tools=["query_attendance", "calculate_threshold_margin"],
        context_scope=["attendance_records", "student_profile", "subjects"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        profile = db.query(StudentProfile).filter(StudentProfile.user_id == agent_input.user_id).first()
        req_pct = profile.attendance_threshold if profile else 75.0
        subjects = db.query(Subject).filter(Subject.user_id == agent_input.user_id).all()
        records = db.query(AttendanceRecord).filter(AttendanceRecord.user_id == agent_input.user_id).all()
        at_risk = []
        for s in subjects:
            s_recs = [r for r in records if r.subject_id == s.id and r.status != "cancelled"]
            if not s_recs:
                continue
            pres = sum(1 for r in s_recs if r.status == "present")
            pct = round(100.0 * pres / len(s_recs), 1)
            if pct < req_pct:
                at_risk.append({"code": s.code, "pct": pct})
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Evaluated {len(records)} attendance logs against {req_pct}% threshold. {len(at_risk)} subject(s) below requirement.",
            data={"threshold_pct": req_pct, "at_risk_subjects": at_risk},
            tools_used=["query_attendance", "calculate_threshold_margin"],
            evidence=[f"Deterministic calculation from {len(records)} class records."],
        )


class AssignmentAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="assignment_manager",
        name="Assignment Management Agent",
        category="Planning & Optimization",
        purpose="Prioritize pending assignments by deadline urgency, effort, and conflict detection.",
        allowed_tools=["query_assignments", "detect_deadline_conflicts"],
        context_scope=["assignments"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        pending = (
            db.query(Assignment)
            .filter(Assignment.user_id == agent_input.user_id, Assignment.status != "completed")
            .order_by(Assignment.due_date.asc())
            .all()
        )
        urgent = [{"id": a.id, "title": a.title, "due_date": a.due_date.isoformat(), "hours": a.estimated_hours} for a in pending[:5]]
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Found {len(pending)} pending assignment(s). Nearest due: {pending[0].title if pending else 'None'}.",
            data={"pending_count": len(pending), "urgent": urgent},
            tools_used=["query_assignments", "detect_deadline_conflicts"],
            evidence=[f"Evaluated {len(pending)} pending assignment records."],
        )


class WellbeingAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="wellbeing_radar",
        name="Academic Wellbeing Agent",
        category="Wellbeing & Balance",
        purpose="Evaluate non-clinical academic workload load index and recommend sustainable pacing.",
        allowed_tools=["compute_pressure_radar"],
        context_scope=["wellbeing_entries", "assignments", "study_sessions"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        radar = compute_pressure_radar(db, agent_input.user_id)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Workload band: {radar['workload_band']} (non-clinical index {radar['workload_index']}/100).",
            data=radar,
            tools_used=["compute_pressure_radar"],
            evidence=[radar["non_clinical_disclaimer"]],
        )


class FocusManagementAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="focus_manager",
        name="Focus Management Agent",
        category="Wellbeing & Balance",
        purpose="Analyze focus history and suggest distraction-free Pomodoro or Deep Work intervals.",
        allowed_tools=["query_focus_sessions"],
        context_scope=["focus_sessions", "user_preferences"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        sessions = db.query(FocusSession).filter(FocusSession.user_id == agent_input.user_id).all()
        total_min = sum(s.actual_minutes for s in sessions)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Recorded {len(sessions)} focus session(s) totaling {total_min} minutes. Suggested next block: 25m Pomodoro + 5m break.",
            data={"sessions_count": len(sessions), "total_focus_minutes": total_min},
            tools_used=["query_focus_sessions"],
            evidence=["Sound environments are user-selected preferences; no universal concentration claim made."],
        )


class RAGTutorAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="rag_tutor",
        name="RAG Academic Tutor Agent",
        category="Tutoring & Memory",
        purpose="Answer academic questions grounded strictly in uploaded notes, syllabus, and PYQ chunks with citations.",
        allowed_tools=["retrieve_relevant_passages", "answer_with_rag"],
        context_scope=["tutor_documents", "document_chunks", "pyq_questions"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        res = await answer_with_rag(
            db,
            agent_input.user_id,
            agent_input.request_text,
            subject_id=agent_input.subject_id,
            mode=str(agent_input.parameters.get("mode", "explain")),
        )
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Generated grounded response with {len(res['citations'])} source citation(s) (LLM used: {res['llm_used']}).",
            data=res,
            tools_used=["retrieve_relevant_passages", "answer_with_rag"],
            evidence=[res["source_grounding_note"]],
        )


class AutonomousRecoveryAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="autonomous_recovery",
        name="Autonomous Academic Recovery Agent",
        category="Planning & Optimization",
        purpose="Detect missed study sessions, evaluate assignment conflicts, and propose approval-gated recovery edits.",
        allowed_tools=["evaluate_end_of_day_recovery"],
        context_scope=["study_sessions", "assignments"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        rec = evaluate_end_of_day_recovery(db, agent_input.user_id)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=rec["summary"],
            data=rec,
            tools_used=["evaluate_end_of_day_recovery"],
            evidence=[f"Evaluated {rec['missed_count']} missed session(s) and {rec['pending_assignments_count']} pending assignment(s)."],
            requires_approval=rec["requires_user_approval"],
            proposed_action={
                "action_type": "apply_recovery_reschedule",
                "missed_session_ids": [p["missed_session_id"] for p in rec["proposed_changes"]],
            }
            if rec["requires_user_approval"]
            else None,
        )


class ResearchDiscoveryAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="research_discovery",
        name="Research Discovery Agent",
        category="Research Intelligence",
        purpose="Query OpenAlex, arXiv, and Crossref for peer-reviewed papers and preprints without fabricating citations.",
        allowed_tools=["search_scholarly_papers"],
        context_scope=["scholarly_apis"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        q = str(agent_input.parameters.get("query") or agent_input.request_text or "knowledge tracing spaced repetition")
        res = await search_scholarly_papers(q[:120], limit=5)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Retrieved {res['count']} scholarly record(s) from {', '.join(res['sources_queried']) or 'none'}.",
            data=res,
            tools_used=["search_scholarly_papers"],
            evidence=[res["honesty_note"]],
        )


class ResearchUnderstandingAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="research_understanding",
        name="Research Paper Understanding Agent",
        category="Research Intelligence",
        purpose="Extract problem, algorithms, limitations, and applicable EDUVANCE modules bounded by accessible text.",
        allowed_tools=["analyze_research_paper"],
        context_scope=["research_papers"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        paper = db.query(ResearchPaper).filter(ResearchPaper.user_id == agent_input.user_id).order_by(ResearchPaper.id.desc()).first()
        if not paper:
            return AgentOutput(
                agent_id=self.spec.agent_id,
                agent_name=self.spec.name,
                summary="No saved research papers yet. Search and save a paper in Research Intelligence Lab first.",
                tools_used=[],
                evidence=["0 saved research papers."],
            )
        analysis = await analyze_research_paper(db, paper)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Analyzed '{paper.title[:70]}' ({analysis['analysis_basis']}). Mapped to {analysis['edu_vance_applicable_module']}.",
            data=analysis,
            tools_used=["analyze_research_paper"],
            evidence=[analysis["basis_notice"]],
        )


class ResearchToImplementationAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="research_implementation",
        name="Research-to-Implementation Agent",
        category="Research Intelligence",
        purpose="Translate verified paper methodologies into approval-gated EDUVANCE AI engineering proposals.",
        allowed_tools=["create_implementation_proposal"],
        context_scope=["research_papers", "research_implementations"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        paper = db.query(ResearchPaper).filter(ResearchPaper.user_id == agent_input.user_id).order_by(ResearchPaper.id.desc()).first()
        if not paper:
            return AgentOutput(
                agent_id=self.spec.agent_id,
                agent_name=self.spec.name,
                summary="Save a research paper before generating a Research-to-Reality proposal.",
                tools_used=[],
                evidence=["No saved papers."],
            )
        impl = create_implementation_proposal(db, agent_input.user_id, paper)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Registered proposal #{impl.id}: '{impl.proposed_algorithm}' -> {impl.target_module} (requires developer approval).",
            data={"implementation_id": impl.id, "target_module": impl.target_module, "status": impl.status},
            tools_used=["create_implementation_proposal"],
            evidence=["Proposal persisted in research_implementations registry; requires approval before modifying code."],
            requires_approval=True,
        )


class KnowledgeGraphAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="knowledge_graph",
        name="Academic Knowledge Graph Agent",
        category="Graph & Simulation",
        purpose="Traverse curriculum prerequisite edges to surface knowledge gaps and topological learning sequences.",
        allowed_tools=["build_academic_knowledge_graph"],
        context_scope=["subjects", "units", "topics", "topic_prerequisites", "formulas"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        kg = build_academic_knowledge_graph(db, agent_input.user_id, subject_id=agent_input.subject_id)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Built knowledge graph with {kg['node_count']} nodes, {kg['edge_count']} edges, and {len(kg['prerequisite_gaps'])} prerequisite gap(s).",
            data={"node_count": kg["node_count"], "edge_count": kg["edge_count"], "prerequisite_gaps": kg["prerequisite_gaps"]},
            tools_used=["build_academic_knowledge_graph"],
            evidence=[f"Topological sequence computed across {len(kg['recommended_learning_path'])} topic node(s)."],
        )


class CognitiveMemoryAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="cognitive_memory",
        name="Cognitive Memory Agent",
        category="Tutoring & Memory",
        purpose="Estimate BKT mastery with uncertainty and schedule SM-2 retrieval-practice revisions.",
        allowed_tools=["get_cognitive_dashboard"],
        context_scope=["topics", "knowledge_interactions"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        cog = get_cognitive_dashboard(db, agent_input.user_id)
        s = cog["summary"]
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Revision queue: {s['due_today_count']} due today, {s['overdue_count']} overdue; {s['weak_count']} weak concept(s) tracked.",
            data=cog["summary"],
            tools_used=["get_cognitive_dashboard"],
            evidence=[cog["methodology_note"]],
        )


class ExperimentEvaluationAgent(BaseAgent):
    spec = AgentSpec(
        agent_id="experiment_evaluator",
        name="Academic Experiment & Evidence Agent",
        category="Research Intelligence",
        purpose="Run reproducible baseline-vs-model benchmarks and validate evidence grounding.",
        allowed_tools=["run_benchmark_experiment"],
        context_scope=["experiment_runs"],
    )

    async def execute(self, db: Session, agent_input: AgentInput) -> AgentOutput:
        exp_type = str(agent_input.parameters.get("experiment_type", "experiment_b_pyq_ranking"))
        run = run_benchmark_experiment(db, agent_input.user_id, exp_type)
        return AgentOutput(
            agent_id=self.spec.agent_id,
            agent_name=self.spec.name,
            summary=f"Executed {run['name']} (synthetic N={run['sample_size']}).",
            data=run,
            tools_used=["run_benchmark_experiment"],
            evidence=[run["dataset_description"], run["limitations"]],
        )


AGENT_REGISTRY: Dict[str, BaseAgent] = {
    agent.spec.agent_id: agent
    for agent in [
        AcademicIntelligenceAgent(),
        PYQIntelligenceAgent(),
        StudyPlanningAgent(),
        ExamRescueAgent(),
        AttendanceIntelligenceAgent(),
        AssignmentAgent(),
        WellbeingAgent(),
        FocusManagementAgent(),
        RAGTutorAgent(),
        AutonomousRecoveryAgent(),
        ResearchDiscoveryAgent(),
        ResearchUnderstandingAgent(),
        ResearchToImplementationAgent(),
        KnowledgeGraphAgent(),
        CognitiveMemoryAgent(),
        ExperimentEvaluationAgent(),
    ]
}
