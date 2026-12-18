# EDUVANCE AI — Architecture & Implementation Plan

## Backend (`backend/`)
- **Framework**: FastAPI + SQLAlchemy + Alembic migrations (`eduvance.db` locally / PostgreSQL via `DATABASE_URL` in production).
- **Authentication & Isolation**: JWT access/refresh tokens (`python-jose` / `passlib`), strict user ownership checks on all resources, export (`/api/auth/export`) and full deletion (`/api/auth/account`).
- **Document & PYQ Services**:
  - `backend/app/services/pyq_engine.py`: Document extraction, OCR fallback, subquestion splitting, metadata auto-detection with confidence flags, provisional topic discovery, exact & cosine-similarity clustering, normalized priority formula.
  - `backend/app/services/exam_prep_engine.py` & `backend/app/api/routes/`: 12-section notes generation, rubric formatting, learning gap checks, adaptive schedules, and section regeneration.
- **Orchestrator & ML**: Typed Pydantic agent contracts, audit trail logging, WebSocket live event streaming (`/ws/events`), deterministic OR-Tools constraint planning, NetworkX graph analytics, and scikit-learn experiment evaluation.

## Frontend (`frontend/`)
- **Stack**: React 18, TypeScript, Tailwind CSS, Framer Motion (`MotionConfig reducedMotion="user"`), Recharts, Lucide React, Vite.
- **Design System**: `frontend/src/index.css` CSS variables (`--edv-bg`, `--edv-surface`, `--edv-border`, `--edv-accent`, `--edv-accent-secondary`) plus `frontend/src/components/ui.tsx` shared primitives and `frontend/src/lib/motion.ts` motion timings (`140–280ms`).
- **Core Workflows**:
  - Public Landing (`LandingPage.tsx`), Auth (`AuthPage.tsx`), Universal Onboarding (`OnboardingPage.tsx`), Profile Configuration (`ProfilePage.tsx`).
  - Command Center (`DashboardPage.tsx`), PYQ Intelligence Studio (`PyqPage.tsx`), Notes & Exam Studio (`ExamPrepPage.tsx`), and full suite of Learning, Management, Research, and Agent modules.
