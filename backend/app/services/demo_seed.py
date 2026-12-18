"""Explicitly labelled MAKAUT ECE Semester 5 demonstration dataset seeder."""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.security import compute_sha256, hash_password
from app.models.academics import (
    Assignment,
    AttendanceRecord,
    Subject,
    Topic,
    TopicFormula,
    TopicPrerequisite,
    Unit,
)
from app.models.intelligence import DocumentChunk, Notification, TutorDocument, WellbeingEntry
from app.models.planning import FocusSession
from app.models.pyq import ExtractedQuestion, PYQDocument
from app.models.user import ConsentRecord, StudentProfile, User, UserPreference
from app.services.planner_engine import generate_adaptive_study_plan
from app.services.pyq_engine import detect_similarity_clusters, recompute_topic_pyq_scores


MAKAUT_ECE_CURRICULUM = [
    {
        "code": "EC501",
        "name": "Electromagnetic Waves & Transmission Lines",
        "credits": 4.0,
        "difficulty": 4,
        "days_to_exam": 11,
        "professor": "Prof. S. Chatterjee",
        "units": [
            (1, "Transmission Line Theory", [
                ("Primary and Secondary Line Constants", "completed", 3, 2.0, 0.82),
                ("Telegrapher Equations & Characteristic Impedance", "needs_revision", 4, 2.5, 0.45),
                ("VSWR, Reflection Coefficient & Smith Chart", "learning", 4, 3.0, 0.35),
            ]),
            (2, "Maxwell Equations & Wave Propagation", [
                ("Maxwell's Equations in Differential & Integral Form", "completed", 3, 2.0, 0.78),
                ("Uniform Plane Waves in Lossy Dielectrics", "not_started", 4, 2.5, 0.15),
                ("Poynting Vector & Power Flow", "not_started", 3, 1.5, 0.15),
            ]),
            (3, "Waveguides & Radiation", [
                ("TE and TM Modes in Rectangular Waveguides", "not_started", 5, 3.5, 0.12),
                ("Hertzian Dipole & Antenna Radiation Resistance", "not_started", 4, 2.5, 0.15),
            ]),
        ],
        "pyqs": [
            (2021, "1", "Derive the Telegrapher equations for a uniform transmission line and obtain the expression for characteristic impedance Z0.", 10, "derivation", 1),
            (2021, "2", "Explain VSWR and reflection coefficient. A 50-ohm line is terminated in 100 + j50 ohm; determine reflection coefficient using Smith chart.", 10, "numerical", 2),
            (2022, "1", "Derive Telegrapher equations for a lossy transmission line and define characteristic impedance.", 10, "derivation", 1),
            (2022, "3", "State and prove Poynting theorem for electromagnetic energy flow in a lossy medium.", 8, "derivation", 2),
            (2023, "1", "Obtain TE10 mode field expressions and cutoff frequency in a rectangular waveguide.", 10, "derivation", 1),
            (2023, "2", "Calculate VSWR and reflection coefficient for a transmission line with Z0=50 ohm and ZL=75-j25 ohm.", 8, "numerical", 2),
            (2024, "1", "Derive the Telegrapher equations and show the condition for distortionless transmission line.", 10, "derivation", 1),
            (2024, "2", "Derive TE and TM mode cutoff frequency equations in an air-filled rectangular waveguide.", 10, "derivation", 2),
        ],
    },
    {
        "code": "EC503",
        "name": "Digital Signal Processing",
        "credits": 4.0,
        "difficulty": 4,
        "days_to_exam": 15,
        "professor": "Prof. A. Banerjee",
        "units": [
            (1, "Discrete-Time Signals & Z-Transform", [
                ("Region of Convergence & Properties of Z-Transform", "completed", 3, 2.0, 0.80),
                ("Inverse Z-Transform via Partial Fractions", "learning", 4, 2.5, 0.42),
            ]),
            (2, "DFT & Fast Fourier Transform", [
                ("Properties of Discrete Fourier Transform (DFT)", "needs_revision", 3, 2.0, 0.50),
                ("Radix-2 DIT and DIF FFT Algorithms", "not_started", 5, 3.5, 0.15),
            ]),
            (3, "IIR & FIR Digital Filter Design", [
                ("Bilinear Transformation & Butterworth IIR Design", "not_started", 4, 3.0, 0.15),
                ("Linear Phase FIR Filter Design using Windowing", "not_started", 4, 2.5, 0.15),
            ]),
        ],
        "pyqs": [
            (2022, "1", "Compute 8-point DFT using Radix-2 DIT FFT butterfly diagram for sequence x[n] = {1,2,3,4,4,3,2,1}.", 10, "numerical", 1),
            (2023, "1", "Explain frequency warping in Bilinear Transformation and design a Butterworth IIR low-pass filter.", 10, "numerical", 1),
            (2024, "1", "Draw the 8-point Radix-2 DIT FFT signal flow graph and calculate computational complexity vs direct DFT.", 10, "numerical", 1),
            (2024, "2", "State circular convolution and Parseval properties of DFT and find Region of Convergence of causal Z-transform.", 8, "short", 2),
        ],
    },
    {
        "code": "EC504",
        "name": "Control Systems & Instrumentation",
        "credits": 3.0,
        "difficulty": 3,
        "days_to_exam": 19,
        "professor": "Prof. R. Sen",
        "units": [
            (1, "Transfer Functions & Time Response", [
                ("Block Diagram Reduction & Mason's Gain Formula", "completed", 3, 2.0, 0.85),
                ("Second-Order System Transient Specifications", "completed", 3, 2.0, 0.78),
            ]),
            (2, "Stability & Frequency Response", [
                ("Routh-Hurwitz Stability Criterion", "learning", 3, 2.0, 0.55),
                ("Root Locus Construction Rules & Bode Plots", "not_started", 4, 3.0, 0.20),
            ]),
        ],
        "pyqs": [
            (2023, "1", "Determine closed-loop stability using Routh-Hurwitz criterion and find range of K.", 8, "numerical", 1),
            (2024, "1", "Sketch the Root Locus for open-loop transfer function G(s)H(s) = K / [s(s+2)(s+4)].", 10, "numerical", 1),
        ],
    },
]


def seed_makaut_template_for_user(db: Session, user: User, with_demo_history: bool = False) -> dict:
    """Populate MAKAUT ECE Semester 5 curriculum (and optional demo PYQ/attendance/assignments) for a user."""
    existing = db.query(Subject).filter(Subject.user_id == user.id).count()
    if existing > 0:
        return {"seeded": False, "message": "User already has subjects configured."}

    today = date.today()
    now = datetime.now(timezone.utc)
    created_topics = []

    for s_data in MAKAUT_ECE_CURRICULUM:
        subj = Subject(
            user_id=user.id,
            code=s_data["code"],
            name=s_data["name"],
            credits=s_data["credits"],
            semester=5,
            difficulty_rating=s_data["difficulty"],
            exam_date=today + timedelta(days=s_data["days_to_exam"]),
            professor=s_data["professor"],
        )
        db.add(subj)
        db.commit()
        db.refresh(subj)

        subj_topics = []
        for u_num, u_title, t_list in s_data["units"]:
            unit = Unit(subject_id=subj.id, unit_number=u_num, title=u_title)
            db.add(unit)
            db.commit()
            db.refresh(unit)

            for t_title, status, diff, est_h, mastery in t_list:
                t = Topic(
                    unit_id=unit.id,
                    subject_id=subj.id,
                    user_id=user.id,
                    title=t_title,
                    learning_status=status if with_demo_history else "not_started",
                    difficulty=diff,
                    estimated_hours=est_h,
                    mastery_prob=mastery if with_demo_history else 0.15,
                    last_revised_at=(now - timedelta(days=3)) if (with_demo_history and mastery > 0.4) else None,
                    next_revision_at=(now + timedelta(days=1)) if (with_demo_history and status == "needs_revision") else None,
                )
                db.add(t)
                db.commit()
                db.refresh(t)
                subj_topics.append(t)
                created_topics.append(t)

        # Link prerequisite chain within each subject
        if len(subj_topics) >= 3:
            db.add(TopicPrerequisite(user_id=user.id, topic_id=subj_topics[1].id, prerequisite_topic_id=subj_topics[0].id))
            db.add(TopicPrerequisite(user_id=user.id, topic_id=subj_topics[2].id, prerequisite_topic_id=subj_topics[1].id))
            db.add(
                TopicFormula(
                    topic_id=subj_topics[1].id,
                    user_id=user.id,
                    title=f"{subj.code} Core Relation",
                    expression="Z0 = sqrt((R + jwL) / (G + jwC));  VSWR = (1 + |Gamma|) / (1 - |Gamma|)" if subj.code == "EC501" else "X[k] = sum_{n=0}^{N-1} x[n] W_N^{nk}",
                    notes="Demonstration reference formula",
                )
            )
            db.commit()

        if with_demo_history:
            # Create PYQDocuments and ExtractedQuestions per year
            by_year = {}
            for yr, qn, qtxt, marks, qtype, pg in s_data["pyqs"]:
                by_year.setdefault(yr, []).append((qn, qtxt, marks, qtype, pg))

            for yr, q_rows in by_year.items():
                doc = PYQDocument(
                    user_id=user.id,
                    subject_id=subj.id,
                    filename=f"[DEMO] MAKAUT_{subj.code}_{yr}_EndSem.pdf",
                    storage_key=f"demo/{subj.code}_{yr}.pdf",
                    sha256=compute_sha256(f"demo-{subj.code}-{yr}".encode()),
                    exam_year=yr,
                    exam_type="End-Semester (Demo Sample)",
                    university="MAKAUT",
                    processing_status="completed",
                    processing_stage="report_generation",
                    progress_pct=100,
                    page_count=2,
                )
                db.add(doc)
                db.commit()
                db.refresh(doc)

                from app.services.pyq_engine import classify_questions_against_topics, normalize_question_text

                raw_qs = [
                    {
                        "question_number": qn,
                        "question_text": qtxt,
                        "normalized_text": normalize_question_text(qtxt),
                        "marks": marks,
                        "question_type": qtype,
                        "page_number": pg,
                    }
                    for qn, qtxt, marks, qtype, pg in q_rows
                ]
                classified = classify_questions_against_topics(raw_qs, subj_topics)
                for c in classified:
                    db.add(
                        ExtractedQuestion(
                            document_id=doc.id,
                            user_id=user.id,
                            subject_id=subj.id,
                            question_number=c["question_number"],
                            question_text=c["question_text"],
                            normalized_text=c["normalized_text"],
                            marks=c["marks"],
                            question_type=c["question_type"],
                            exam_year=yr,
                            page_number=c["page_number"],
                            unit_id=c["unit_id"],
                            topic_id=c["topic_id"],
                            classification_confidence=c["confidence"],
                            manually_verified=False,
                        )
                    )
                db.commit()

            detect_similarity_clusters(db, user.id, subj.id)
            recompute_topic_pyq_scores(db, user.id, subj.id)

            # Attendance records (e.g., EC501 at 72% warning, EC503 at 85%, EC504 at 80%)
            total_cls = 18
            pres_cnt = 13 if subj.code == "EC501" else (15 if subj.code == "EC503" else 14)
            for idx in range(total_cls):
                db.add(
                    AttendanceRecord(
                        user_id=user.id,
                        subject_id=subj.id,
                        class_date=today - timedelta(days=total_cls - idx),
                        status="present" if idx < pres_cnt else "absent",
                        notes="Demo lecture log",
                    )
                )
            db.commit()

    if with_demo_history:
        first_subj = db.query(Subject).filter(Subject.user_id == user.id, Subject.code == "EC501").first()
        second_subj = db.query(Subject).filter(Subject.user_id == user.id, Subject.code == "EC503").first()

        db.add(
            Assignment(
                user_id=user.id,
                subject_id=first_subj.id if first_subj else None,
                title="[DEMO] Transmission Line Smith Chart Lab Report",
                description="Plot VSWR circle and single-stub matching impedance on Smith chart.",
                due_date=now + timedelta(days=2),
                estimated_hours=2.5,
                priority="critical",
                status="in_progress",
                subtasks_json=json.dumps([
                    {"title": "Normalize load impedance zL", "done": True},
                    {"title": "Draw VSWR circle and locate matching stub point", "done": False},
                    {"title": "Verify reflection coefficient magnitude", "done": False},
                ]),
            )
        )
        db.add(
            Assignment(
                user_id=user.id,
                subject_id=second_subj.id if second_subj else None,
                title="[DEMO] 8-Point Radix-2 DIT FFT MATLAB/Python Assignment",
                description="Verify FFT butterfly stages against manual computation.",
                due_date=now + timedelta(days=5),
                estimated_hours=3.0,
                priority="high",
                status="pending",
                subtasks_json=json.dumps([
                    {"title": "Bit-reverse input sequence", "done": False},
                    {"title": "Compute 3-stage butterfly twiddle products", "done": False},
                ]),
            )
        )

        # Sample Focus Sessions (>=6 so KMeans+PCA works immediately on demo!)
        for i in range(7):
            db.add(
                FocusSession(
                    user_id=user.id,
                    subject_id=first_subj.id if (i % 2 == 0 and first_subj) else (second_subj.id if second_subj else None),
                    mode="pomodoro" if i % 2 == 0 else "deep_work",
                    planned_minutes=25 if i % 2 == 0 else 50,
                    actual_minutes=25 if i % 2 == 0 else (45 if i != 3 else 20),
                    ambient_sound="rain",
                    session_goal="PYQ derivation & numerical practice",
                    completed=(i != 3),
                    started_at=now - timedelta(days=6 - i, hours=2),
                    ended_at=now - timedelta(days=6 - i, hours=1),
                )
            )

        # Sample Wellbeing entries
        for i, (stress, sat, sleep) in enumerate([(3, 4, 7.2), (4, 3, 6.4), (3, 4, 7.0), (4, 3, 6.2)]):
            db.add(
                WellbeingEntry(
                    user_id=user.id,
                    stress_level=stress,
                    workload_satisfaction=sat,
                    sleep_hours=sleep,
                    break_frequency="regular" if i % 2 == 0 else "minimal",
                    notes="Demo self-report entry",
                    recorded_at=now - timedelta(days=3 - i),
                )
            )

        # Sample Tutor Document (for RAG citation demonstration)
        demo_note = (
            "Telegrapher Equations and Characteristic Impedance (EC501 Unit 1):\n"
            "For a uniform two-wire transmission line with per-unit-length series resistance R, inductance L, "
            "shunt conductance G, and capacitance C, applying KVL and KCL across an infinitesimal segment dz yields:\n"
            "dV/dz = -(R + jwL)I and dI/dz = -(G + jwC)V.\n"
            "Differentiating gives d^2V/dz^2 = gamma^2 V, where propagation constant gamma = sqrt((R + jwL)(G + jwC)) = alpha + j*beta.\n"
            "The characteristic impedance is Z0 = sqrt((R + jwL) / (G + jwC)).\n"
            "Condition for distortionless line: R/L = G/C, making alpha = sqrt(RG) and phase velocity independent of frequency.\n"
            "VSWR = (1 + |Gamma|) / (1 - |Gamma|), where reflection coefficient Gamma = (ZL - Z0) / (ZL + Z0)."
        )
        td = TutorDocument(
            user_id=user.id,
            subject_id=first_subj.id if first_subj else None,
            title="[DEMO] EC501 Transmission Line Lecture Notes",
            doc_type="notes",
            filename="EC501_Transmission_Line_Notes_Demo.txt",
            storage_key="demo/ec501_notes.txt",
            sha256=compute_sha256(demo_note.encode()),
            page_count=1,
            chunk_count=1,
            status="indexed",
        )
        db.add(td)
        db.commit()
        db.refresh(td)
        db.add(
            DocumentChunk(
                document_id=td.id,
                user_id=user.id,
                subject_id=first_subj.id if first_subj else None,
                chunk_index=0,
                page_number=1,
                content=demo_note,
                token_estimate=140,
            )
        )

        db.add(
            Notification(
                user_id=user.id,
                category="attendance_warning",
                title="EC501 Attendance Below 75% Threshold",
                message="Your recorded attendance in EC501 (Electromagnetic Waves) is 72.2%. Attend the next 2 classes to cross 75%.",
                severity="warning",
                action_url="/attendance",
            )
        )
        db.commit()

        generate_adaptive_study_plan(db, user.id, horizon_days=7)

    return {"seeded": True, "subjects_created": len(MAKAUT_ECE_CURRICULUM)}


def ensure_demo_account(db: Session) -> User:
    """Create or return the explicitly labelled MAKAUT ECE demo student account."""
    demo_email = "demo@eduvance.ai"
    user = db.query(User).filter(User.email == demo_email).first()
    if not user:
        user = User(
            email=demo_email,
            full_name="Aarav Sen (Demo MAKAUT ECE)",
            hashed_password=hash_password("EduvanceDemo2026!"),
            role="student",
            is_demo=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        db.add(
            StudentProfile(
                user_id=user.id,
                university="MAKAUT (Maulana Abul Kalam Azad University of Technology)",
                regulation="R21 / AICTE",
                department="Electronics & Communication Engineering (ECE)",
                academic_year="3rd Year",
                semester=5,
                attendance_threshold=75.0,
                daily_study_hours=4.5,
                sleep_target_hours=7.0,
                preferred_study_time="evening",
                learning_speed="moderate",
                target_cgpa=8.8,
                bio="Explicitly labelled demonstration account showcasing a MAKAUT 5th-Semester ECE workflow.",
                onboarding_completed=True,
            )
        )
        db.add(ConsentRecord(user_id=user.id, research_network_opt_in=False, wellbeing_radar_opt_in=True))
        db.add(UserPreference(user_id=user.id))
        db.commit()

    seed_makaut_template_for_user(db, user, with_demo_history=True)
    return user
