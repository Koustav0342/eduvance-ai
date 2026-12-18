"""AI Exam Preparation Intelligence Engine API routes."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import compute_sha256, validate_upload
from app.core.storage import get_storage
from app.models.academics import Subject
from app.models.pyq import ExamNote, PYQDocument
from app.models.user import User
from app.services.exam_prep_engine import (
    _serialize_exam_note,
    generate_exam_notes_for_topic,
    generate_personalized_recommendations_and_gaps,
    regenerate_note_section,
    topic_interactive_tutor,
)
from app.services.planner_engine import generate_adaptive_study_plan
from app.services.pyq_engine import process_pyq_document_pipeline

router = APIRouter(prefix="/api/exam-prep", tags=["AI Exam Preparation Intelligence Engine"])


class GenerateNotesRequest(BaseModel):
    subject_id: int
    topic_id: int
    language: str = Field(default="english", pattern="^(english|bengali|bilingual)$")
    style: str = Field(default="detailed", pattern="^(detailed|short_revision|formula_sheet)$")
    makaut_mode: bool = True
    priority_tier: str = "High Priority"


class RegenerateSectionRequest(BaseModel):
    section_key: str
    language: Optional[str] = Field(default=None, pattern="^(english|bengali|bilingual)$")
    style: Optional[str] = Field(default=None, pattern="^(detailed|short_revision|formula_sheet)$")
    makaut_mode: Optional[bool] = None


class TopicTutorRequest(BaseModel):
    subject_id: int
    topic_id: int
    prompt: str = Field(min_length=2, max_length=2000)
    language: str = Field(default="english", pattern="^(english|bengali|bilingual)$")


class PrepPlanDurationRequest(BaseModel):
    duration_mode: str = Field(default="7d", pattern="^(today|3d|7d|15d|48h)$")
    daily_hours: Optional[float] = Field(default=None, ge=1.0, le=12.0)


@router.post("/batch-upload", status_code=status.HTTP_201_CREATED)
async def batch_upload_pyqs(
    subject_id: int = Form(...),
    university: str = Form(""),
    department: str = Form(""),
    programme: str = Form(""),
    semester: Optional[int] = Form(None),
    regulation: str = Form(""),
    exam_type: str = Form("End-Semester"),
    exam_years_json: str = Form("[]"),
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload and process a batch of 1–10 question papers (PDF/scanned PDF/JPG/PNG/TXT) with per-file status."""
    import json

    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")

    try:
        years = json.loads(exam_years_json)
        if not isinstance(years, list):
            years = []
    except Exception:
        years = []

    storage = get_storage()
    results = []
    for idx, f in enumerate(files[:10]):
        filename = f.filename or f"paper_{idx+1}.pdf"
        yr_val = years[idx] if idx < len(years) and isinstance(years[idx], int) else None
        try:
            content = await f.read()
            validate_upload(filename, content, {".pdf", ".png", ".jpg", ".jpeg", ".txt", ".docx"})
            storage_key = storage.save_bytes(current_user.id, "pyq_papers", filename, content)
            doc = PYQDocument(
                user_id=current_user.id,
                subject_id=subj.id,
                filename=filename,
                storage_key=storage_key,
                sha256=compute_sha256(content),
                mime_type=f.content_type or "application/pdf",
                file_size_bytes=len(content),
                exam_year=yr_val,
                exam_type=exam_type,
                university=university,
                department=department,
                programme=programme,
                semester=semester,
                regulation=regulation,
                processing_status="queued",
            )
            db.add(doc)
            db.commit()
            db.refresh(doc)
            process_pyq_document_pipeline(db, doc, content)
            results.append(
                {
                    "filename": filename,
                    "document_id": doc.id,
                    "status": doc.processing_status,
                    "page_count": doc.page_count,
                    "ocr_used": doc.ocr_used,
                    "error": doc.error_message,
                }
            )
        except Exception as exc:
            detail = getattr(exc, "detail", str(exc))
            results.append({"filename": filename, "document_id": None, "status": "failed", "error": detail})

    return {"uploaded_count": sum(1 for r in results if r["status"] == "completed"), "files": results}


@router.get("/intelligence/{subject_id}")
def get_exam_prep_intelligence(
    subject_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    return generate_personalized_recommendations_and_gaps(db, current_user.id, subject_id)


@router.get("/notes")
def list_exam_notes(
    subject_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ExamNote).filter(ExamNote.user_id == current_user.id)
    if subject_id:
        q = q.filter(ExamNote.subject_id == subject_id)
    notes = q.order_by(ExamNote.updated_at.desc()).all()
    return [_serialize_exam_note(n) for n in notes]


@router.post("/notes/generate", status_code=status.HTTP_201_CREATED)
async def generate_exam_notes(
    payload: GenerateNotesRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return await generate_exam_notes_for_topic(
            db,
            current_user.id,
            subject_id=payload.subject_id,
            topic_id=payload.topic_id,
            language=payload.language,
            style=payload.style,
            makaut_mode=payload.makaut_mode,
            priority_tier=payload.priority_tier,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/notes/{note_id}/regenerate-section")
async def regenerate_section(
    note_id: int,
    payload: RegenerateSectionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return await regenerate_note_section(
            db,
            current_user.id,
            note_id=note_id,
            section_key=payload.section_key,
            language=payload.language,
            style=payload.style,
            makaut_mode=payload.makaut_mode,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/topic-tutor")
async def ask_topic_tutor(
    payload: TopicTutorRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return await topic_interactive_tutor(
            db,
            current_user.id,
            subject_id=payload.subject_id,
            topic_id=payload.topic_id,
            prompt=payload.prompt,
            language=payload.language,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/adaptive-plan")
def generate_duration_prep_plan(
    payload: PrepPlanDurationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    days_map = {"today": 1, "3d": 3, "7d": 7, "15d": 15, "48h": 2}
    days = days_map[payload.duration_mode]
    return generate_adaptive_study_plan(
        db,
        current_user.id,
        horizon_days=days,
        daily_hours_override=payload.daily_hours,
        plan_type="exam_prep_" + payload.duration_mode,
    )
