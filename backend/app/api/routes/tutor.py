"""RAG Academic Tutor routes: document ingestion, citation-grounded Q&A, and SSE streaming."""
from __future__ import annotations

import json
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import validate_upload
from app.models.intelligence import TutorDocument
from app.models.user import User
from app.services.llm_provider import llm_service
from app.services.rag_tutor import answer_with_rag, ingest_tutor_document

router = APIRouter(prefix="/api/tutor", tags=["RAG Academic Tutor"])


class TutorAskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    subject_id: Optional[int] = None
    mode: str = Field(default="explain", pattern="^(explain|derivation|flashcards|mcq|summary)$")
    language: str = Field(default="english", pattern="^(english|bengali|bilingual)$")


@router.get("/documents")
def list_tutor_documents(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    docs = (
        db.query(TutorDocument)
        .filter(TutorDocument.user_id == current_user.id)
        .order_by(TutorDocument.created_at.desc())
        .all()
    )
    return [
        {
            "id": d.id,
            "subject_id": d.subject_id,
            "title": d.title,
            "doc_type": d.doc_type,
            "filename": d.filename,
            "page_count": d.page_count,
            "chunk_count": d.chunk_count,
            "status": d.status,
            "injection_flags": json.loads(d.injection_flags_json or "[]"),
            "created_at": d.created_at.isoformat(),
        }
        for d in docs
    ]


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_tutor_document(
    title: str = Form(...),
    doc_type: str = Form("notes"),
    subject_id: Optional[int] = Form(None),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content = await file.read()
    filename = file.filename or "notes.pdf"
    validate_upload(filename, content, {".pdf", ".txt", ".md", ".png", ".jpg", ".jpeg"})
    doc = ingest_tutor_document(
        db,
        current_user.id,
        title=title,
        doc_type=doc_type,
        filename=filename,
        file_bytes=content,
        subject_id=subject_id,
    )
    return {
        "id": doc.id,
        "title": doc.title,
        "page_count": doc.page_count,
        "chunk_count": doc.chunk_count,
        "status": doc.status,
        "injection_flags": json.loads(doc.injection_flags_json or "[]"),
    }


@router.post("/ask")
async def ask_tutor(payload: TutorAskRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return await answer_with_rag(
        db,
        current_user.id,
        question=payload.question,
        subject_id=payload.subject_id,
        mode=payload.mode,
        language=payload.language,
    )


@router.post("/ask-stream")
async def ask_tutor_stream(payload: TutorAskRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    res = await answer_with_rag(
        db,
        current_user.id,
        question=payload.question,
        subject_id=payload.subject_id,
        mode=payload.mode,
        language=payload.language,
    )
    meta = {
        "citations": res["citations"],
        "llm_used": res["llm_used"],
        "llm_provider": res["llm_provider"],
        "source_grounding_note": res["source_grounding_note"],
        "evidence_sufficient": res["evidence_sufficient"],
    }
    return StreamingResponse(llm_service.stream_text_sse(res["answer"], meta=meta), media_type="text/event-stream")
