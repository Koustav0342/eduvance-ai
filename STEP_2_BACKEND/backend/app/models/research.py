"""Research Intelligence Lab, Research-to-Reality registry, and Experiment Studio models."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ResearchPaper(Base):
    __tablename__ = "research_papers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    external_id: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    source: Mapped[str] = mapped_column(String(32), default="openalex", nullable=False)
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    authors_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    publication_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    doi: Mapped[str] = mapped_column(String(180), default="", nullable=False)
    abstract: Mapped[str] = mapped_column(Text, default="", nullable=False)
    venue: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    publisher: Mapped[str] = mapped_column(String(180), default="", nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), default="", nullable=False)
    open_access_url: Mapped[str] = mapped_column(String(500), default="", nullable=False)
    is_open_access: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    publication_type: Mapped[str] = mapped_column(String(64), default="journal-article", nullable=False)
    citation_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    category: Mapped[str] = mapped_column(String(80), default="Educational AI", nullable=False)
    analysis_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    analysis_basis: Mapped[str] = mapped_column(String(32), default="metadata_only", nullable=False)
    saved: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ResearchImplementation(Base):
    __tablename__ = "research_implementations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    paper_id: Mapped[int] = mapped_column(ForeignKey("research_papers.id", ondelete="CASCADE"), nullable=False, index=True)
    proposed_algorithm: Mapped[str] = mapped_column(String(255), nullable=False)
    target_module: Mapped[str] = mapped_column(String(120), nullable=False)
    new_module_path: Mapped[str] = mapped_column(String(220), default="", nullable=False)
    dependencies_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    dataset_requirements: Mapped[str] = mapped_column(Text, default="", nullable=False)
    evaluation_methodology: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="discovered", nullable=False)
    test_results_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    comparison_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    limitations: Mapped[str] = mapped_column(Text, default="", nullable=False)
    approved_by_user: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ExperimentRun(Base):
    __tablename__ = "experiment_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    experiment_type: Mapped[str] = mapped_column(String(80), nullable=False)
    dataset_description: Mapped[str] = mapped_column(Text, nullable=False)
    sample_size: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    config_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    baseline_metrics_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    model_metrics_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    statistical_summary_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    limitations: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="completed", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
