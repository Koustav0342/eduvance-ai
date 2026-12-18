"""Pydantic schemas for authentication, profile, consent, and preferences."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: "UserSummary"


class UserSummary(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_demo: bool
    onboarding_completed: bool


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    country: Optional[str] = Field(default=None, max_length=80)
    education_level: Optional[str] = Field(default=None, max_length=64)
    institution_type: Optional[str] = Field(default=None, max_length=64)
    university: Optional[str] = Field(default=None, max_length=150)
    programme: Optional[str] = Field(default=None, max_length=120)
    regulation: Optional[str] = Field(default=None, max_length=80)
    department: Optional[str] = Field(default=None, max_length=120)
    term_system: Optional[str] = Field(default=None, max_length=48)
    academic_year: Optional[str] = Field(default=None, max_length=32)
    semester: Optional[int] = Field(default=None, ge=1, le=12)
    marking_scheme: Optional[str] = Field(default=None, max_length=80)
    academic_language: Optional[str] = Field(default=None, max_length=48)
    attendance_threshold: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    daily_study_hours: Optional[float] = Field(default=None, ge=0.5, le=16.0)
    sleep_target_hours: Optional[float] = Field(default=None, ge=4.0, le=12.0)
    preferred_study_time: Optional[str] = Field(default=None, max_length=32)
    learning_speed: Optional[str] = Field(default=None, max_length=32)
    target_cgpa: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    bio: Optional[str] = Field(default=None, max_length=1000)
    onboarding_completed: Optional[bool] = None


class ProfileResponse(BaseModel):
    user_id: int
    email: str
    full_name: str
    is_demo: bool
    country: str
    education_level: str
    institution_type: str
    university: str
    programme: str
    regulation: str
    department: str
    term_system: str
    academic_year: str
    semester: int
    marking_scheme: str
    academic_language: str
    attendance_threshold: float
    daily_study_hours: float
    sleep_target_hours: float
    preferred_study_time: str
    learning_speed: str
    target_cgpa: float
    bio: str
    onboarding_completed: bool


class ConsentUpdate(BaseModel):
    research_network_opt_in: Optional[bool] = None
    wellbeing_radar_opt_in: Optional[bool] = None
    ml_personalization_opt_in: Optional[bool] = None


class ConsentResponse(BaseModel):
    research_network_opt_in: bool
    wellbeing_radar_opt_in: bool
    ml_personalization_opt_in: bool
    consent_version: str
    consented_at: Optional[datetime]
    revoked_at: Optional[datetime]


class PreferenceUpdate(BaseModel):
    reminder_assignments: Optional[bool] = None
    reminder_exams: Optional[bool] = None
    reminder_attendance: Optional[bool] = None
    reminder_revisions: Optional[bool] = None
    reminder_missed_targets: Optional[bool] = None
    preferred_ambient_sound: Optional[str] = None
    pomodoro_work_min: Optional[int] = Field(default=None, ge=10, le=120)
    pomodoro_break_min: Optional[int] = Field(default=None, ge=3, le=45)
