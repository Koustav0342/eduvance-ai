"""PYQ Upload Centre and PYQ Intelligence Analytics routes."""
from __future__ import annotations

import json
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import SessionLocal, get_db
from app.core.events import event_broker
from app.core.security import compute_sha256, validate_upload
from app.core.storage import get_storage
from app.models.academics import Subject, Topic, Unit
from app.models.intelligence import BackgroundJob
from app.models.pyq import ExtractedQuestion, PYQDocument
from app.models.user import User
from app.services.pyq_engine import (
    detect_similarity_clusters,
    process_pyq_document_pipeline,
    recompute_topic_pyq_scores,
)

router = APIRouter(prefix="/api/pyq", tags=["PYQ Intelligence"])


class QuestionVerifyUpdate(BaseModel):
    topic_id: Optional[int] = None
    unit_id: Optional[int] = None
    subtopic: Optional[str] = None
    marks: Optional[int] = Field(default=None, ge=1, le=50)
    question_text: Optional[str] = None
    manually_verified: bool = True


class DocumentMetadataUpdate(BaseModel):
    university: Optional[str] = None
    department: Optional[str] = None
    programme: Optional[str] = None
    semester: Optional[int] = Field(default=None, ge=1, le=10)
    exam_year: Optional[int] = Field(default=None, ge=2000, le=2035)
    exam_type: Optional[str] = None
    regulation: Optional[str] = None
    metadata_confirmed: bool = True


class RecomputeWeightsRequest(BaseModel):
    frequency: float = Field(default=0.30, ge=0.0, le=1.0)
    recency: float = Field(default=0.20, ge=0.0, le=1.0)
    marks: float = Field(default=0.25, ge=0.0, le=1.0)
    confidence: float = Field(default=0.10, ge=0.0, le=1.0)
    prep_gap: float = Field(default=0.15, ge=0.0, le=1.0)


def _run_pyq_background_job(doc_id: int, job_id: int, storage_key: str, user_id: int) -> None:
    db = SessionLocal()
    try:
        job = db.get(BackgroundJob, job_id)
        doc = db.get(PYQDocument, doc_id)
        if not job or not doc:
            return
        job.status = "running"
        job.stage = "document_extraction"
        job.progress_pct = 25
        db.commit()

        storage = get_storage()
        file_bytes = storage.read_bytes(storage_key)
        process_pyq_document_pipeline(db, doc, file_bytes)

        job.status = "completed"
        job.stage = "report_generation"
        job.progress_pct = 100
        job.result_json = json.dumps({"document_id": doc.id, "subject_id": doc.subject_id})
        db.commit()
    except Exception as exc:
        job = db.get(BackgroundJob, job_id)
        if job:
            job.status = "failed"
            job.error_message = str(exc)[:400]
            db.commit()
    finally:
        db.close()


@router.get("/documents")
def list_pyq_documents(
    subject_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(PYQDocument).filter(PYQDocument.user_id == current_user.id)
    if subject_id:
        q = q.filter(PYQDocument.subject_id == subject_id)
    docs = q.order_by(PYQDocument.id.desc()).all()
    return [
        {
            "id": d.id,
            "subject_id": d.subject_id,
            "filename": d.filename,
            "exam_year": d.exam_year,
            "exam_type": d.exam_type,
            "university": d.university,
            "department": d.department,
            "programme": d.programme,
            "semester": d.semester,
            "regulation": d.regulation,
            "detected_metadata": json.loads(d.detected_metadata_json or "{}"),
            "metadata_confirmed": d.metadata_confirmed,
            "processing_status": d.processing_status,
            "processing_stage": d.processing_stage,
            "progress_pct": d.progress_pct,
            "ocr_used": d.ocr_used,
            "page_count": d.page_count,
            "error_message": d.error_message,
            "created_at": d.created_at.isoformat(),
        }
        for d in docs
    ]


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_pyq_paper(
    background_tasks: BackgroundTasks,
    subject_id: int = Form(...),
    exam_year: Optional[int] = Form(None),
    exam_type: str = Form("End-Semester"),
    university: str = Form(""),
    department: str = Form(""),
    semester: Optional[int] = Form(None),
    regulation: str = Form(""),
    process_async: bool = Form(False),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")

    content = await file.read()
    filename = file.filename or "pyq_paper.pdf"
    validate_upload(filename, content, {".pdf", ".png", ".jpg", ".jpeg", ".txt", ".docx"})

    storage = get_storage()
    storage_key = storage.save_bytes(current_user.id, "pyq_papers", filename, content)

    doc = PYQDocument(
        user_id=current_user.id,
        subject_id=subj.id,
        filename=filename,
        storage_key=storage_key,
        sha256=compute_sha256(content),
        mime_type=file.content_type or "application/pdf",
        file_size_bytes=len(content),
        exam_year=exam_year,
        exam_type=exam_type,
        university=university,
        department=department,
        semester=semester,
        regulation=regulation,
        processing_status="queued",
        processing_stage="upload_validation",
        progress_pct=10,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    job = BackgroundJob(
        user_id=current_user.id,
        job_type="pyq_processing",
        status="queued",
        progress_pct=10,
        stage="upload_validation",
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    if process_async:
        background_tasks.add_task(_run_pyq_background_job, doc.id, job.id, storage_key, current_user.id)
        return {"document_id": doc.id, "job_id": job.id, "status": "queued"}

    # Synchronous processing returns extracted results immediately for instant UI feedback
    process_pyq_document_pipeline(db, doc, content)
    job.status = "completed"
    job.stage = "report_generation"
    job.progress_pct = 100
    job.result_json = json.dumps({"document_id": doc.id})
    db.commit()

    await event_broker.publish(
        current_user.id,
        "pyq_processed",
        {"document_id": doc.id, "subject_id": subj.id, "filename": filename},
    )

    q_count = db.query(ExtractedQuestion).filter(ExtractedQuestion.document_id == doc.id).count()
    return {
        "document_id": doc.id,
        "job_id": job.id,
        "status": doc.processing_status,
        "questions_extracted": q_count,
        "ocr_used": doc.ocr_used,
        "page_count": doc.page_count,
        "error_message": doc.error_message,
    }


@router.get("/analytics/{subject_id}")
def get_pyq_analytics(subject_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    return recompute_topic_pyq_scores(db, current_user.id, subject_id)


@router.post("/recompute/{subject_id}")
def recompute_pyq_with_weights(
    subject_id: int,
    payload: RecomputeWeightsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    subj = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    total_w = payload.frequency + payload.recency + payload.marks + payload.confidence + payload.prep_gap
    if total_w <= 0:
        raise HTTPException(status_code=400, detail="Weights must sum to a positive value.")
    norm = {
        "frequency": payload.frequency / total_w,
        "recency": payload.recency / total_w,
        "marks": payload.marks / total_w,
        "confidence": payload.confidence / total_w,
        "prep_gap": payload.prep_gap / total_w,
    }
    return recompute_topic_pyq_scores(db, current_user.id, subject_id, weights=norm)


@router.get("/questions/{subject_id}")
def list_extracted_questions(subject_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    topics = {t.id: t.title for t in db.query(Topic).filter(Topic.user_id == current_user.id, Topic.subject_id == subject_id).all()}
    units = {u.id: f"Unit {u.unit_number}: {u.title}" for u in db.query(Unit).filter(Unit.subject_id == subject_id).all()}
    qs = (
        db.query(ExtractedQuestion)
        .filter(ExtractedQuestion.user_id == current_user.id, ExtractedQuestion.subject_id == subject_id)
        .order_by(ExtractedQuestion.id.asc())
        .all()
    )
    return [
        {
            "id": q.id,
            "document_id": q.document_id,
            "question_number": q.question_number,
            "subquestion_id": q.subquestion_id,
            "section_label": q.section_label,
            "is_or_alternative": q.is_or_alternative,
            "question_text": q.question_text,
            "marks": q.marks,
            "question_type": q.question_type,
            "bloom_level": q.bloom_level,
            "exam_year": q.exam_year,
            "page_number": q.page_number,
            "unit_id": q.unit_id,
            "unit_title": units.get(q.unit_id, "Unassigned"),
            "topic_id": q.topic_id,
            "topic_title": topics.get(q.topic_id, "Unclassified"),
            "subtopic": q.subtopic,
            "provisional_topic": q.provisional_topic,
            "classification_confidence": q.classification_confidence,
            "manually_verified": q.manually_verified,
            "match_type": q.match_type,
            "similarity_cluster_id": q.similarity_cluster_id,
        }
        for q in qs
    ]


@router.patch("/questions/{question_id}")
def update_extracted_question(
    question_id: int,
    payload: QuestionVerifyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ExtractedQuestion).filter(ExtractedQuestion.id == question_id, ExtractedQuestion.user_id == current_user.id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    if payload.topic_id is not None:
        t = db.query(Topic).filter(Topic.id == payload.topic_id, Topic.user_id == current_user.id).first()
        if not t:
            raise HTTPException(status_code=404, detail="Target topic not found.")
        q.topic_id = t.id
        q.unit_id = t.unit_id
        q.classification_confidence = 1.0
    elif payload.unit_id is not None:
        q.unit_id = payload.unit_id
    if payload.subtopic is not None:
        q.subtopic = payload.subtopic.strip()
    if payload.marks is not None:
        q.marks = payload.marks
    if payload.question_text is not None:
        q.question_text = payload.question_text.strip()
    q.manually_verified = payload.manually_verified
    db.commit()

    detect_similarity_clusters(db, current_user.id, q.subject_id)
    analytics = recompute_topic_pyq_scores(db, current_user.id, q.subject_id)
    return {"updated": True, "question_id": q.id, "updated_topic_rankings_count": len(analytics["topic_rankings"])}


@router.patch("/documents/{document_id}")
def update_document_metadata(
    document_id: int,
    payload: DocumentMetadataUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(PYQDocument).filter(PYQDocument.id == document_id, PYQDocument.user_id == current_user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="PYQ document not found.")
    for field in ["university", "department", "programme", "semester", "exam_year", "exam_type", "regulation"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(doc, field, val)
    doc.metadata_confirmed = payload.metadata_confirmed
    if payload.exam_year is not None:
        db.query(ExtractedQuestion).filter(ExtractedQuestion.document_id == doc.id).update({"exam_year": payload.exam_year})
    db.commit()
    recompute_topic_pyq_scores(db, current_user.id, doc.subject_id)
    return {"updated": True, "document_id": doc.id, "metadata_confirmed": doc.metadata_confirmed}
