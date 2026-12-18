"""Authentication, onboarding, profile, consent, preferences, data export, and account deletion routes."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, record_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.core.rate_limit import limit_auth_requests
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.academics import Assignment, AttendanceRecord, Subject, Topic
from app.models.planning import FocusSession, StudyPlan, StudySession
from app.models.pyq import PYQDocument
from app.models.user import ConsentRecord, StudentProfile, User, UserPreference
from app.schemas.auth import (
    ConsentResponse,
    ConsentUpdate,
    LoginRequest,
    PreferenceUpdate,
    ProfileResponse,
    ProfileUpdate,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
    UserSummary,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication & Profile"])
settings = get_settings()


def _build_token_response(user: User, profile: StudentProfile) -> TokenResponse:
    access = create_access_token(str(user.id), role=user.role)
    refresh = create_refresh_token(str(user.id), role=user.role)
    return TokenResponse(
        access_token=access,
        refresh_token=refresh,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=UserSummary(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=user.role,
            is_demo=user.is_demo,
            onboarding_completed=profile.onboarding_completed,
        ),
    )


def _ensure_user_records(db: Session, user: User) -> tuple[StudentProfile, ConsentRecord, UserPreference]:
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    if not profile:
        profile = StudentProfile(user_id=user.id)
        db.add(profile)
    consent = db.query(ConsentRecord).filter(ConsentRecord.user_id == user.id).first()
    if not consent:
        consent = ConsentRecord(user_id=user.id)
        db.add(consent)
    prefs = db.query(UserPreference).filter(UserPreference.user_id == user.id).first()
    if not prefs:
        prefs = UserPreference(user_id=user.id)
        db.add(prefs)
    db.commit()
    db.refresh(profile)
    db.refresh(consent)
    db.refresh(prefs)
    return profile, consent, prefs


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(limit_auth_requests)])
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role="student",
        is_demo=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    profile, _, _ = _ensure_user_records(db, user)
    record_audit(db, user.id, "user_registered", "user", str(user.id), {"email": email}, request)
    return _build_token_response(user, profile)


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(limit_auth_requests)])
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        record_audit(db, None, "login_failed", "user", email, {}, request)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated.")

    profile, _, _ = _ensure_user_records(db, user)
    record_audit(db, user.id, "user_logged_in", "user", str(user.id), {}, request)
    return _build_token_response(user, profile)


@router.post("/demo-login", response_model=TokenResponse, dependencies=[Depends(limit_auth_requests)])
def demo_login(request: Request, db: Session = Depends(get_db)):
    """Sign into the explicitly labelled MAKAUT ECE Semester 5 demonstration account."""
    from app.services.demo_seed import ensure_demo_account

    user = ensure_demo_account(db)
    profile, _, _ = _ensure_user_records(db, user)
    record_audit(db, user.id, "demo_user_logged_in", "user", str(user.id), {}, request)
    return _build_token_response(user, profile)


@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(payload: RefreshRequest, db: Session = Depends(get_db)):
    decoded = decode_token(payload.refresh_token, expected_type="refresh")
    user_id = int(decoded["sub"])
    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account unavailable.")
    profile, _, _ = _ensure_user_records(db, user)
    return _build_token_response(user, profile)


@router.get("/me", response_model=ProfileResponse)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile, _, _ = _ensure_user_records(db, current_user)
    return ProfileResponse(
        user_id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        is_demo=current_user.is_demo,
        country=profile.country,
        education_level=profile.education_level,
        institution_type=profile.institution_type,
        university=profile.university,
        programme=profile.programme,
        regulation=profile.regulation,
        department=profile.department,
        term_system=profile.term_system,
        academic_year=profile.academic_year,
        semester=profile.semester,
        marking_scheme=profile.marking_scheme,
        academic_language=profile.academic_language,
        attendance_threshold=profile.attendance_threshold,
        daily_study_hours=profile.daily_study_hours,
        sleep_target_hours=profile.sleep_target_hours,
        preferred_study_time=profile.preferred_study_time,
        learning_speed=profile.learning_speed,
        target_cgpa=profile.target_cgpa,
        bio=profile.bio,
        onboarding_completed=profile.onboarding_completed,
    )


@router.put("/profile", response_model=ProfileResponse)
def update_profile(
    payload: ProfileUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile, _, _ = _ensure_user_records(db, current_user)
    data = payload.model_dump(exclude_unset=True)
    if "full_name" in data and data["full_name"]:
        current_user.full_name = data.pop("full_name").strip()
    for key, val in data.items():
        if hasattr(profile, key) and val is not None:
            setattr(profile, key, val)
    db.commit()
    db.refresh(profile)
    record_audit(db, current_user.id, "profile_updated", "student_profile", str(profile.id), {"fields": list(payload.model_dump(exclude_unset=True).keys())}, request)
    return get_me(current_user=current_user, db=db)


@router.get("/consent", response_model=ConsentResponse)
def get_consent(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _, consent, _ = _ensure_user_records(db, current_user)
    return ConsentResponse(
        research_network_opt_in=consent.research_network_opt_in,
        wellbeing_radar_opt_in=consent.wellbeing_radar_opt_in,
        ml_personalization_opt_in=consent.ml_personalization_opt_in,
        consent_version=consent.consent_version,
        consented_at=consent.consented_at,
        revoked_at=consent.revoked_at,
    )


@router.put("/consent", response_model=ConsentResponse)
def update_consent(
    payload: ConsentUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _, consent, _ = _ensure_user_records(db, current_user)
    now = datetime.now(timezone.utc)
    if payload.research_network_opt_in is not None:
        consent.research_network_opt_in = payload.research_network_opt_in
        if payload.research_network_opt_in:
            consent.consented_at = now
            consent.revoked_at = None
        else:
            consent.revoked_at = now
    if payload.wellbeing_radar_opt_in is not None:
        consent.wellbeing_radar_opt_in = payload.wellbeing_radar_opt_in
    if payload.ml_personalization_opt_in is not None:
        consent.ml_personalization_opt_in = payload.ml_personalization_opt_in
    db.commit()
    db.refresh(consent)
    record_audit(db, current_user.id, "consent_updated", "consent_record", str(consent.id), payload.model_dump(exclude_unset=True), request)
    return get_consent(current_user=current_user, db=db)


@router.get("/preferences")
def get_preferences(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _, _, prefs = _ensure_user_records(db, current_user)
    return {
        "reminder_assignments": prefs.reminder_assignments,
        "reminder_exams": prefs.reminder_exams,
        "reminder_attendance": prefs.reminder_attendance,
        "reminder_revisions": prefs.reminder_revisions,
        "reminder_missed_targets": prefs.reminder_missed_targets,
        "preferred_ambient_sound": prefs.preferred_ambient_sound,
        "pomodoro_work_min": prefs.pomodoro_work_min,
        "pomodoro_break_min": prefs.pomodoro_break_min,
    }


@router.put("/preferences")
def update_preferences(
    payload: PreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _, _, prefs = _ensure_user_records(db, current_user)
    for k, v in payload.model_dump(exclude_unset=True).items():
        if hasattr(prefs, k) and v is not None:
            setattr(prefs, k, v)
    db.commit()
    db.refresh(prefs)
    return get_preferences(current_user=current_user, db=db)


@router.get("/export")
def export_my_data(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Export all user-owned academic records for data portability."""
    profile, consent, prefs = _ensure_user_records(db, current_user)
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).all()
    topics = db.query(Topic).filter(Topic.user_id == current_user.id).all()
    assignments = db.query(Assignment).filter(Assignment.user_id == current_user.id).all()
    attendance = db.query(AttendanceRecord).filter(AttendanceRecord.user_id == current_user.id).all()
    pyq_docs = db.query(PYQDocument).filter(PYQDocument.user_id == current_user.id).all()
    plans = db.query(StudyPlan).filter(StudyPlan.user_id == current_user.id).all()
    sessions = db.query(StudySession).filter(StudySession.user_id == current_user.id).all()
    focus = db.query(FocusSession).filter(FocusSession.user_id == current_user.id).all()

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "user": {"id": current_user.id, "email": current_user.email, "full_name": current_user.full_name},
        "profile": {
            "university": profile.university,
            "regulation": profile.regulation,
            "department": profile.department,
            "semester": profile.semester,
        },
        "consent": {
            "research_network_opt_in": consent.research_network_opt_in,
            "wellbeing_radar_opt_in": consent.wellbeing_radar_opt_in,
        },
        "preferences": {
            "preferred_ambient_sound": prefs.preferred_ambient_sound,
        },
        "counts": {
            "subjects": len(subjects),
            "topics": len(topics),
            "assignments": len(assignments),
            "attendance_records": len(attendance),
            "pyq_documents": len(pyq_docs),
            "study_plans": len(plans),
            "study_sessions": len(sessions),
            "focus_sessions": len(focus),
        },
        "subjects": [{"id": s.id, "code": s.code, "name": s.name, "semester": s.semester} for s in subjects],
        "topics": [{"id": t.id, "title": t.title, "learning_status": t.learning_status, "mastery_prob": t.mastery_prob} for t in topics],
        "assignments": [{"id": a.id, "title": a.title, "status": a.status, "due_date": a.due_date.isoformat()} for a in assignments],
    }


@router.delete("/account", status_code=status.HTTP_200_OK)
def delete_my_account(request: Request, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Permanently delete the authenticated student's account and cascade-delete all owned records."""
    uid = current_user.id
    email = current_user.email
    record_audit(db, uid, "account_deleted", "user", str(uid), {"email": email}, request)
    db.delete(current_user)
    db.commit()
    return {"status": "deleted", "message": "Account and all associated academic records have been permanently deleted."}
