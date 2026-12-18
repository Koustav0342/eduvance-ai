"""Research Discovery, Paper Analysis, Research-to-Reality Engine, Knowledge Graph, Cognitive Memory, Digital Twin, and ML Experiment Studio routes."""
from __future__ import annotations

import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, record_audit
from app.core.database import get_db
from app.models.research import ExperimentRun, ResearchImplementation, ResearchPaper
from app.models.user import User
from app.services.cognitive_memory import get_cognitive_dashboard, record_recall_interaction
from app.services.digital_twin import analyze_causal_interventions, simulate_digital_twin_scenario
from app.services.knowledge_graph import build_academic_knowledge_graph
from app.services.ml_lab import (
    MODEL_REGISTRY,
    cluster_user_study_patterns,
    recommend_next_topics,
    run_benchmark_experiment,
)
from app.services.research_lab import (
    analyze_research_paper,
    create_implementation_proposal,
    search_scholarly_papers,
)

router = APIRouter(prefix="/api/research", tags=["Research, KG, BKT, Twin & ML Lab"])


class SavePaperRequest(BaseModel):
    external_id: str = ""
    source: str = "openalex"
    title: str
    authors: List[str] = Field(default_factory=list)
    publication_year: Optional[int] = None
    doi: str = ""
    abstract: str = ""
    venue: str = ""
    publisher: str = ""
    source_url: str = ""
    open_access_url: str = ""
    is_open_access: bool = False
    publication_type: str = "journal-article"
    citation_count: Optional[int] = None
    category: str = "Educational AI"


class ImplUpdateRequest(BaseModel):
    status: Optional[str] = None
    approved_by_user: Optional[bool] = None


class RecallInteractionRequest(BaseModel):
    topic_id: int
    is_correct: bool
    confidence_reported: int = Field(default=3, ge=1, le=5)
    response_time_sec: float = Field(default=25.0, ge=1.0, le=600.0)


class DigitalTwinRequest(BaseModel):
    daily_study_hours: float = Field(default=4.0, ge=0.5, le=14.0)
    horizon_days: int = Field(default=14, ge=3, le=60)
    missed_days: int = Field(default=0, ge=0, le=20)
    strategy: str = Field(default="balanced", pattern="^(balanced|hard_first|pyq_first|assignment_first)$")
    extra_assignment_hours: float = Field(default=0.0, ge=0.0, le=40.0)
    revise_twice: bool = False


class RunExperimentRequest(BaseModel):
    experiment_type: str = Field(
        default="experiment_b_pyq_ranking",
        pattern="^(experiment_a_planner|experiment_b_pyq_ranking|experiment_f_knowledge_tracing|experiment_g_duration)$",
    )
    sample_size: int = Field(default=120, ge=40, le=500)


# --- SCHOLARLY DISCOVERY & RESEARCH-TO-REALITY ---
@router.get("/discover")
async def discover_papers(
    q: str,
    limit: int = 8,
    year_from: Optional[int] = None,
    open_access_only: bool = False,
    current_user: User = Depends(get_current_user),
):
    if len(q.strip()) < 2:
        raise HTTPException(status_code=400, detail="Search query must be at least 2 characters.")
    return await search_scholarly_papers(q.strip(), limit=limit, year_from=year_from, open_access_only=open_access_only)


@router.get("/papers")
def list_saved_papers(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    papers = (
        db.query(ResearchPaper)
        .filter(ResearchPaper.user_id == current_user.id)
        .order_by(ResearchPaper.created_at.desc())
        .all()
    )
    return [
        {
            "id": p.id,
            "source": p.source,
            "title": p.title,
            "authors": json.loads(p.authors_json or "[]"),
            "publication_year": p.publication_year,
            "doi": p.doi,
            "abstract": p.abstract,
            "venue": p.venue,
            "publisher": p.publisher,
            "source_url": p.source_url,
            "open_access_url": p.open_access_url,
            "is_open_access": p.is_open_access,
            "publication_type": p.publication_type,
            "citation_count": p.citation_count,
            "category": p.category,
            "analysis": json.loads(p.analysis_json or "{}"),
            "analysis_basis": p.analysis_basis,
            "created_at": p.created_at.isoformat(),
        }
        for p in papers
    ]


@router.post("/papers", status_code=status.HTTP_201_CREATED)
def save_paper(payload: SavePaperRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    paper = ResearchPaper(
        user_id=current_user.id,
        external_id=payload.external_id,
        source=payload.source,
        title=payload.title[:500],
        authors_json=json.dumps(payload.authors),
        publication_year=payload.publication_year,
        doi=payload.doi,
        abstract=payload.abstract,
        venue=payload.venue,
        publisher=payload.publisher,
        source_url=payload.source_url,
        open_access_url=payload.open_access_url,
        is_open_access=payload.is_open_access,
        publication_type=payload.publication_type,
        citation_count=payload.citation_count,
        category=payload.category,
    )
    db.add(paper)
    db.commit()
    db.refresh(paper)
    return {"id": paper.id, "title": paper.title}


@router.delete("/papers/{paper_id}")
def delete_paper(paper_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.query(ResearchPaper).filter(ResearchPaper.id == paper_id, ResearchPaper.user_id == current_user.id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Paper not found.")
    db.delete(p)
    db.commit()
    return {"deleted": True}


@router.post("/papers/{paper_id}/analyze")
async def analyze_paper(paper_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    paper = db.query(ResearchPaper).filter(ResearchPaper.id == paper_id, ResearchPaper.user_id == current_user.id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found.")
    return await analyze_research_paper(db, paper)


@router.get("/implementations")
def list_implementations(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    impls = (
        db.query(ResearchImplementation)
        .filter(ResearchImplementation.user_id == current_user.id)
        .order_by(ResearchImplementation.created_at.desc())
        .all()
    )
    papers = {p.id: p.title for p in db.query(ResearchPaper).filter(ResearchPaper.user_id == current_user.id).all()}
    return [
        {
            "id": im.id,
            "paper_id": im.paper_id,
            "paper_title": papers.get(im.paper_id, ""),
            "proposed_algorithm": im.proposed_algorithm,
            "target_module": im.target_module,
            "new_module_path": im.new_module_path,
            "dependencies": json.loads(im.dependencies_json or "[]"),
            "dataset_requirements": im.dataset_requirements,
            "evaluation_methodology": im.evaluation_methodology,
            "status": im.status,
            "limitations": im.limitations,
            "approved_by_user": im.approved_by_user,
            "created_at": im.created_at.isoformat(),
        }
        for im in impls
    ]


@router.post("/papers/{paper_id}/propose-implementation", status_code=status.HTTP_201_CREATED)
def propose_implementation(paper_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    paper = db.query(ResearchPaper).filter(ResearchPaper.id == paper_id, ResearchPaper.user_id == current_user.id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found.")
    impl = create_implementation_proposal(db, current_user.id, paper)
    return {"id": impl.id, "status": impl.status, "target_module": impl.target_module}


@router.patch("/implementations/{impl_id}")
def update_implementation(
    impl_id: int,
    payload: ImplUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    impl = db.query(ResearchImplementation).filter(ResearchImplementation.id == impl_id, ResearchImplementation.user_id == current_user.id).first()
    if not impl:
        raise HTTPException(status_code=404, detail="Implementation record not found.")
    if payload.approved_by_user is not None:
        impl.approved_by_user = payload.approved_by_user
        if payload.approved_by_user and impl.status == "feasibility_checked":
            impl.status = "approved"
    if payload.status is not None:
        impl.status = payload.status
    db.commit()
    record_audit(db, current_user.id, "research_impl_updated", "research_implementation", str(impl.id), payload.model_dump(exclude_unset=True))
    return {"id": impl.id, "status": impl.status, "approved_by_user": impl.approved_by_user}


# --- KNOWLEDGE GRAPH & COGNITIVE MEMORY ---
@router.get("/knowledge-graph")
def get_knowledge_graph(subject_id: Optional[int] = None, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return build_academic_knowledge_graph(db, current_user.id, subject_id=subject_id)


@router.get("/cognitive-memory")
def cognitive_memory_dashboard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_cognitive_dashboard(db, current_user.id)


@router.post("/cognitive-memory/interact")
def cognitive_memory_interact(payload: RecallInteractionRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        return record_recall_interaction(
            db,
            current_user.id,
            topic_id=payload.topic_id,
            is_correct=payload.is_correct,
            confidence_reported=payload.confidence_reported,
            response_time_sec=payload.response_time_sec,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


# --- DIGITAL TWIN & CAUSAL LAB ---
@router.post("/digital-twin/simulate")
def digital_twin_simulate(payload: DigitalTwinRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return simulate_digital_twin_scenario(
        db,
        current_user.id,
        daily_study_hours=payload.daily_study_hours,
        horizon_days=payload.horizon_days,
        missed_days=payload.missed_days,
        strategy=payload.strategy,
        extra_assignment_hours=payload.extra_assignment_hours,
        revise_twice=payload.revise_twice,
    )


@router.get("/causal-lab")
def causal_lab(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return analyze_causal_interventions(db, current_user.id)


# --- ML RESEARCH LAB & EXPERIMENT STUDIO ---
@router.get("/ml-models")
def get_ml_models(current_user: User = Depends(get_current_user)):
    return MODEL_REGISTRY


@router.get("/ml-clustering")
def get_study_clustering(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return cluster_user_study_patterns(db, current_user.id)


@router.get("/recommendations")
def get_topic_recommendations(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return recommend_next_topics(db, current_user.id, limit=8)


@router.get("/experiments")
def list_experiments(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    runs = (
        db.query(ExperimentRun)
        .filter(ExperimentRun.user_id == current_user.id)
        .order_by(ExperimentRun.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id": r.id,
            "name": r.name,
            "experiment_type": r.experiment_type,
            "dataset_description": r.dataset_description,
            "sample_size": r.sample_size,
            "is_synthetic": r.is_synthetic,
            "baseline_metrics": json.loads(r.baseline_metrics_json or "{}"),
            "model_metrics": json.loads(r.model_metrics_json or "{}"),
            "statistical_summary": json.loads(r.statistical_summary_json or "{}"),
            "limitations": r.limitations,
            "created_at": r.created_at.isoformat(),
        }
        for r in runs
    ]


@router.post("/experiments/run", status_code=status.HTTP_201_CREATED)
def run_experiment(payload: RunExperimentRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return run_benchmark_experiment(
        db,
        current_user.id,
        experiment_type=payload.experiment_type,
        sample_size=payload.sample_size,
    )
