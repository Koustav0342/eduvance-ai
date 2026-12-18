# EDUVANCE AI — Verification & Test Report

**Verified Date:** 2026-12-15

## 1. Backend Automated Suite (`pytest`)
- **Command:** `cd backend; ..\backend\.venv\Scripts\python.exe -m pytest -v`
- **Result:** **14 passed**, 0 failed (1 DeprecationWarning from Starlette `httpx` wrapper).
- **Test Coverage Executed:**
  - `tests/test_academics_and_pyq.py`:
    - `test_attendance_calculations_and_simulation` — PASSED
    - `test_pyq_pdf_upload_extraction_classification_and_manual_correction` — PASSED
    - `test_assignment_deadline_conflict_detection` — PASSED
  - `tests/test_agents_planner_research.py`:
    - `test_full_makaut_demo_workflow_and_agents` — PASSED
    - `test_wellbeing_and_privacy_cohort_threshold` — PASSED
  - `tests/test_auth_and_security.py`:
    - `test_health_endpoint` — PASSED
    - `test_register_login_refresh_and_profile` — PASSED
    - `test_user_data_isolation` — PASSED
    - `test_upload_magic_byte_and_extension_validation` — PASSED
    - `test_prompt_injection_sanitization` — PASSED
    - `test_data_export_and_account_deletion` — PASSED
    - `test_universal_global_profile_has_no_hardcoded_institution` — PASSED
  - `tests/test_exam_prep_engine.py`:
    - `test_batch_upload_unknown_marks_recommendations_and_notes_generation` — PASSED
  - `tests/test_universal_multi_department_pyq.py`:
    - `test_universal_eight_subject_pyq_ingestion_without_predefined_syllabus` — PASSED

## 2. Frontend Build & Unit Suite (`tsc`, `vite build`, `vitest`)
- **Build Command:** `cd frontend; npm run build` (`tsc -b && vite build`)
- **Build Result:** Exited 0 (`✓ 2397 modules transformed`, built in `15.39s`).
- **Unit Test Command:** `cd frontend; npm test` (`vitest run`)
- **Unit Test Result:** **3 passed**, 0 failed in `src/test/app.test.tsx`:
  - `renders the global SaaS hero headline, product preview, and theme toggle on LandingPage` — PASSED
  - `renders Sign In, Create Account, and Sample Workspace controls on AuthPage` — PASSED
  - `renders universal academic onboarding without hardcoded institution values` — PASSED
