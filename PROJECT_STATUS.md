# EDUVANCE AI — Project Status

**Tagline:** *Your Entire Academic World. One Intelligent System.*  
**Status Date:** 2026-12-15

## Completed Core Architecture

1. **Universal Global Academic Profile & Zero Institution Lock-In**
   - `StudentProfile` (`backend/app/models/user.py`) supports `country`, `education_level`, `institution_type`, `university`, `programme`, `regulation`, `department`, `term_system`, `academic_year`, `semester`, `marking_scheme`, and `academic_language`.
   - New accounts register with empty `university` and `department` fields and configure their own context during Onboarding (`frontend/src/pages/OnboardingPage.tsx`) or Profile settings (`frontend/src/pages/ProfilePage.tsx`).
   - Database migrations managed via Alembic (`backend/alembic/versions/aa7066787c39_universal_global_profile.py`).

2. **Universal PYQ Intelligence Studio & Exam Preparation Engine**
   - Supports PDF, scanned PDF, JPG/PNG, DOCX, and TXT uploads with magic-byte validation (`backend/app/core/security.py`).
   - Extraction & segmentation pipeline (`backend/app/services/pyq_engine.py`): PDF parsing via PyMuPDF / pdfplumber, Tesseract OCR fallback where installed, question/subquestion segmentation, Bloom taxonomy inference, numerical vs. theoretical tagging, exact & TF-IDF semantic similarity clustering, provisional topic discovery when no official syllabus exists, and transparent evidence-weighted topic priority scoring.
   - Interactive Tabbed PYQ Workspace (`frontend/src/pages/PyqPage.tsx`) with Overview, Extracted Questions (search + multi-filter + manual verification), Topics & Priority breakdown, Repetition clusters, Yearly Trends, Marks & Bloom breakdown, Syllabus Mapping, Source Documents confirmation, and CSV / JSON report exports.
   - 12-Section Exam Notes & Topic Tutor Studio (`frontend/src/pages/ExamPrepPage.tsx`) with per-section regeneration and configurable rubric toggles.

3. **Academic Management, AI Orchestration & Research Suite**
   - **Multi-Agent Orchestrator**: 16 specialized agents with typed schemas, execution telemetry, and human-in-the-loop approval gates.
   - **RAG Academic Tutor & Cognitive Memory**: Chunked document retrieval with source citations, flashcards, quizzes, SM-2 spaced repetition, and Bayesian Knowledge Tracing tracking.
   - **Adaptive Study Planner & 48h Exam Rescue**: Deterministic scheduling with conflict adaptation and feasibility constraints.
   - **Attendance Intelligence & Assignments**: Threshold simulation, planned-absence impact, and deadline conflict alerts.
   - **Academic Wellbeing & Focus Studio**: Non-clinical workload balance indicators, data deletion controls, and distraction-free timer sessions.
   - **Research Discovery, Knowledge Graph, Digital Twin & ML Experiment Lab**: OpenAlex/arXiv/Crossref discovery, NetworkX prerequisite graph, counterfactual scenario analysis, and reproducible scikit-learn benchmarks.

4. **Visual Reconstruction ("EDUVANCE — INTELLIGENCE IN MOTION")**
   - Semantic Dark (`#090B12` / `#0E111B` / `#141927` with `#8B7CFF` & `#56C7F2` accents) and Warm Light (`#FAFBFD` / `#FFFFFF` / `#F1F4F9`) token system in `frontend/src/index.css`.
   - Unified `AppShell` (`frontend/src/components/AppShell.tsx`) with grouped navigation (`Overview`, `Learning`, `Management`, `Research`, `Intelligence`, `Personal`), global command palette (`Ctrl+K`), theme toggle, optional sound toggle, and live WebSocket status indicator.
