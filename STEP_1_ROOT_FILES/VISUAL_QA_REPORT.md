# EDUVANCE AI — Visual & Engineering QA Report (`VISUAL_QA_REPORT.md`)

**Report Date:** 2026-12-15

## 1. Automated Verification Executed (Post-Final-Edit)
- **TypeScript & Production Bundle (`cd frontend; npm run build`):**
  - Status: **PASSED** (`tsc -b && vite build`, 2398 modules transformed, built in `9.58s`, 0 errors).
- **Frontend Unit Tests (`cd frontend; npm test`):**
  - Status: **PASSED** (`src/test/app.test.tsx`: **3/3 tests passed** in `4.89s`).
  - Covered: Asymmetrical Hero headline + Product Preview + Theme Toggle (`LandingPage`), Sign In / Create Account / Sample Workspace (`AuthPage`), and empty non-hardcoded institutional inputs (`OnboardingPage`).
- **Backend Automated Test Suite (`cd backend; ..\\backend\\.venv\\Scripts\\python.exe -m pytest -v`):**
  - Status: **PASSED** (**14/14 tests passed** in `8.86s`).
  - Covered: Health & DB connectivity, register/login/refresh/profile, international non-MAKAUT profile persistence (`test_universal_global_profile_has_no_hardcoded_institution`), per-user data isolation, magic-byte file upload validation, prompt-injection sanitization, JSON export & deletion, attendance simulation, PYQ PDF extraction/classification/correction, multi-department 8-subject PYQ ingestion, exam prep notes, 16-agent orchestrator, and non-clinical wellbeing threshold checks.
- **Live Server & Proxy Verification:**
  - Backend (`http://127.0.0.1:8012/health`) and Frontend Vite Proxy (`http://127.0.0.1:5173/health`) both returned `HTTP 200` (`status: "healthy"`, `database: "connected"`).

## 2. Static Visual & Theme Consistency Audit
- Removed `CursorGlow`, particle canvas overlays, bouncing indicators, and deprecated `cursorGlow` toggle in `SettingsPage.tsx`.
- Normalized surface/input colors across all pages and Recharts tooltips to CSS variables (`--edv-bg`, `--edv-bg-secondary`, `--edv-surface`, `--edv-input`, `--edv-border`, `--edv-text`, `--edv-text-secondary`), plus Knowledge Graph SVG strokes/labels.
- Verified zero remaining hardcoded MAKAUT/ECE strings in `OnboardingPage.tsx`, `ProfilePage.tsx`, `DashboardPage.tsx`, `SyllabusPage.tsx`, `PyqPage.tsx`, `CommandPalette.tsx`, and prompt chips in `ExamPrepPage.tsx` (optional MAKAUT 2M/5M/7M rubric checkbox remains disabled unless opted in or profile university matches).

## 3. Interactive Browser Inspection Status
- During live browser inspection of `http://127.0.0.1:5173`, the user triggered a manual takeover (`Stop`) on the browser pane (`agent-tab-5`).
- Per system policy, automated browser navigation and screenshot capture were halted immediately upon user takeover. Multi-viewport (`1440px`, `768px`, `390px`) screenshot capture awaits user handoff or direct inspection in the active browser tab.
