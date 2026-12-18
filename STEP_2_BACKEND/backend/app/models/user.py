"""User, student profile, consent, and notification preference models."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="student", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    profile: Mapped["StudentProfile"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    consent: Mapped["ConsentRecord"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    preferences: Mapped["UserPreference"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")


class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    country: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    education_level: Mapped[str] = mapped_column(String(64), default="Undergraduate", nullable=False)
    institution_type: Mapped[str] = mapped_column(String(64), default="University", nullable=False)
    university: Mapped[str] = mapped_column(String(150), default="", nullable=False)
    programme: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    regulation: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    department: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    term_system: Mapped[str] = mapped_column(String(48), default="Semester", nullable=False)
    academic_year: Mapped[str] = mapped_column(String(32), default="Year 1", nullable=False)
    semester: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    marking_scheme: Mapped[str] = mapped_column(String(80), default="Percentage / GPA", nullable=False)
    academic_language: Mapped[str] = mapped_column(String(48), default="English", nullable=False)
    attendance_threshold: Mapped[float] = mapped_column(Float, default=75.0, nullable=False)
    daily_study_hours: Mapped[float] = mapped_column(Float, default=4.5, nullable=False)
    sleep_target_hours: Mapped[float] = mapped_column(Float, default=7.0, nullable=False)
    preferred_study_time: Mapped[str] = mapped_column(String(32), default="evening", nullable=False)
    learning_speed: Mapped[str] = mapped_column(String(32), default="moderate", nullable=False)
    target_cgpa: Mapped[float] = mapped_column(Float, default=8.5, nullable=False)
    bio: Mapped[str] = mapped_column(Text, default="", nullable=False)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="profile")


class ConsentRecord(Base):
    __tablename__ = "consent_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    research_network_opt_in: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    wellbeing_radar_opt_in: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    ml_personalization_opt_in: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    consent_version: Mapped[str] = mapped_column(String(32), default="v1.0", nullable=False)
    consented_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped["User"] = relationship(back_populates="consent")


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    reminder_assignments: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    reminder_exams: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    reminder_attendance: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    reminder_revisions: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    reminder_missed_targets: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    preferred_ambient_sound: Mapped[str] = mapped_column(String(32), default="rain", nullable=False)
    pomodoro_work_min: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    pomodoro_break_min: Mapped[int] = mapped_column(Integer, default=5, nullable=False)

    user: Mapped["User"] = relationship(back_populates="preferences")
