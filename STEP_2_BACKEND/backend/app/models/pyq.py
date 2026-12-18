"""PYQ document uploads, extracted questions (with subquestion & nullable marks), and generated Exam Notes models."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PYQDocument(Base):
    __tablename__ = "pyq_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(500), nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(80), default="application/pdf", nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    exam_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    exam_type: Mapped[str] = mapped_column(String(64), default="End-Semester", nullable=False)
    university: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    department: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    programme: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    semester: Mapped[int | None] = mapped_column(Integer, nullable=True)
    regulation: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    detected_metadata_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    metadata_confirmed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    processing_status: Mapped[str] = mapped_column(String(32), default="queued", nullable=False)
    processing_stage: Mapped[str] = mapped_column(String(64), default="upload_validation", nullable=False)
    progress_pct: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    ocr_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    page_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_message: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ExtractedQuestion(Base):
    __tablename__ = "extracted_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    document_id: Mapped[int] = mapped_column(ForeignKey("pyq_documents.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True)
    question_number: Mapped[str] = mapped_column(String(32), default="1", nullable=False)
    subquestion_id: Mapped[str] = mapped_column(String(24), default="", nullable=False)
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    normalized_text: Mapped[str] = mapped_column(Text, nullable=False)
    marks: Mapped[int | None] = mapped_column(Integer, nullable=True)  # None = unknown (never invented)
    question_type: Mapped[str] = mapped_column(String(32), default="short", nullable=False)
    bloom_level: Mapped[str] = mapped_column(String(24), default="Understand", nullable=False)
    section_label: Mapped[str] = mapped_column(String(48), default="", nullable=False)
    is_or_alternative: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    exam_year: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    page_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    unit_id: Mapped[int | None] = mapped_column(ForeignKey("units.id", ondelete="SET NULL"), nullable=True, index=True)
    topic_id: Mapped[int | None] = mapped_column(ForeignKey("topics.id", ondelete="SET NULL"), nullable=True, index=True)
    subtopic: Mapped[str] = mapped_column(String(180), default="", nullable=False)
    provisional_topic: Mapped[str] = mapped_column(String(180), default="", nullable=False)
    classification_confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    manually_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    similarity_cluster_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    duplicate_of_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    match_type: Mapped[str] = mapped_column(String(32), default="unique", nullable=False)


class ExamNote(Base):
    __tablename__ = "exam_notes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True)
    topic_id: Mapped[int | None] = mapped_column(ForeignKey("topics.id", ondelete="SET NULL"), nullable=True, index=True)
    topic_title: Mapped[str] = mapped_column(String(220), nullable=False)
    priority_tier: Mapped[str] = mapped_column(String(48), default="High Priority", nullable=False)
    language: Mapped[str] = mapped_column(String(24), default="english", nullable=False)  # english|bengali|bilingual
    style: Mapped[str] = mapped_column(String(32), default="detailed", nullable=False)  # detailed|short_revision|formula_sheet
    makaut_mode: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sections_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)  # Sections A..L
    source_pyqs_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    llm_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
