<div align="center">

# EDUVANCE AI

### *The Intelligence Layer for Your Entire Academic World.*

[![Live Deployment](https://img.shields.io/badge/Live_App-eduvance--web.onrender.com-635BFF?style=for-the-badge&logo=render&logoColor=white)](https://eduvance-web.onrender.com)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI_0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](backend/app/main.py)
[![React 18](https://img.shields.io/badge/Frontend-React_18_%2B_TypeScript-61DAFB?style=for-the-badge&logo=react&logoColor=black)](frontend/src/App.tsx)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL_%2F_SQLite-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](render.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-35C98B?style=for-the-badge)](LICENSE)

**[Launch Live Website → https://eduvance-web.onrender.com](https://eduvance-web.onrender.com)**  
**[GitHub Repository → https://github.com/Koustav0342/eduvance-ai](https://github.com/Koustav0342/eduvance-ai)**

</div>

---

## Overview

**EDUVANCE AI** is a universal, institution-independent Academic Intelligence & Research Platform. Built with a multi-agent FastAPI backend and an Obsidian Dark / Editorial Light React + TypeScript interface, it helps learners across **any country, education level, institution, term structure (Semester / Trimester / Annual / Credit), and discipline** turn raw syllabi, question papers, and notes into an adaptive preparation and research system.

> **Live Website:** [https://eduvance-web.onrender.com](https://eduvance-web.onrender.com)  
> *(Note: Free-tier Render containers may take ~30–50 seconds to wake up on the very first cold request.)*

---

## Core Platform Modules

| Module | Capabilities | Key File(s) |
|---|---|---|
| **Academic Command Center** | Asymmetric overview connecting Today's Study Timeline, Course Mastery & Attendance charts, AI Priority Queue, Exam Horizon, Workload Balance, and Orchestrator Telemetry | [DashboardPage.tsx](frontend/src/pages/DashboardPage.tsx) |
| **Universal Academic Setup** | Institution-agnostic onboarding & profile calibration (`country`, `education_level`, `institution_type`, `university`, `programme`, `department`, `term_system`, `marking_scheme`, `academic_language`) | [OnboardingPage.tsx](frontend/src/pages/OnboardingPage.tsx), [user.py](backend/app/models/user.py) |
| **Universal PYQ Intelligence Studio** | Upload PDFs, scanned PDFs, DOCX, JPG/PNG, or TXT papers; OCR fallback; subquestion segmentation; Bloom taxonomy; exact vs. TF-IDF semantic repetition clustering; provisional topic discovery; manual correction; CSV/JSON report exports | [PyqPage.tsx](frontend/src/pages/PyqPage.tsx), [pyq_engine.py](backend/app/services/pyq_engine.py) |
| **Exam Notes & Prep Studio** | Multi-year batch PYQ gap analysis + structured 12-section exam notes with derivations, solved numericals, optional rubric formatting (`2M/5M/7M`), and single-section regeneration | [ExamPrepPage.tsx](frontend/src/pages/ExamPrepPage.tsx), [exam_prep_engine.py](backend/app/services/exam_prep_engine.py) |
| **Source-Grounded RAG AI Tutor** | SSE-streamed tutor grounded in user-uploaded lecture material with page citations, multi-turn history, flashcards, MCQs, and multilingual options (English / Bengali / Bilingual) | [TutorPage.tsx](frontend/src/pages/TutorPage.tsx), [rag_tutor.py](backend/app/services/rag_tutor.py) |
| **Study Planner & 48h Exam Rescue** | Google OR-Tools CP-SAT constraint optimization respecting study capacity (85% active / 15% buffer), missed-session recovery proposals, and emergency P1/P2/P3 two-night exam triage | [PlannerPage.tsx](frontend/src/pages/PlannerPage.tsx), [planner_engine.py](backend/app/services/planner_engine.py) |
| **16-Agent Central Orchestrator** | Intent routing across 16 specialized agents with typed Pydantic schemas, audit logs (`agent_executions`, `agent_step_logs`), and human approval gates before schedule changes | [AgentCenterPage.tsx](frontend/src/pages/AgentCenterPage.tsx), [orchestrator.py](backend/app/agents/orchestrator.py) |
| **Scholarly Research & Knowledge Graph** | Live OpenAlex, arXiv, and Crossref literature discovery with abstract-bounded analysis, NetworkX prerequisite DAG explorer, and Research-to-Implementation tracking | [ResearchPage.tsx](frontend/src/pages/ResearchPage.tsx), [KnowledgeGraphPage.tsx](frontend/src/pages/KnowledgeGraphPage.tsx) |
| **Digital Twin, Cognitive Memory & ML Lab** | Counterfactual schedule simulation, Bayesian Knowledge Tracing + SM-2 spaced repetition, KMeans/PCA study-pattern clustering, and reproducible scikit-learn experiment benchmarks | [DigitalTwinPage.tsx](frontend/src/pages/DigitalTwinPage.tsx), [MlLabPage.tsx](frontend/src/pages/MlLabPage.tsx) |
| **Focus Studio & Relaxing Music** | Pomodoro / Deep Work timer with user-controlled Web Audio relaxing music (`Midnight Lo-Fi Ambient Pads`, `Deep Obsidian Harmony`, `Soft Rain & Wind Chimes`, `Calm Ocean Waves`, `Night Breeze`, `Brown Noise`) and persistent topbar playback | [FocusPage.tsx](frontend/src/pages/FocusPage.tsx), [relaxingAudio.ts](frontend/src/lib/relaxingAudio.ts) |
| **Attendance, Assignments & Wellbeing** | Deterministic attendance threshold simulator, assignment deadline conflict detection, non-clinical Academic Pressure Radar, JSON export, and permanent account deletion | [AttendancePage.tsx](frontend/src/pages/AttendancePage.tsx), [SettingsPage.tsx](frontend/src/pages/SettingsPage.tsx) |

---

## System Architecture

```mermaid
flowchart TD
    UI["React 18 + TypeScript UI (Obsidian Dark / Editorial Light)"] -->|REST + JWT + SSE + WebSocket| API["FastAPI Backend"]
    API --> ORCH["Central Multi-Agent Orchestrator (16 Typed Agents)"]
    ORCH --> PYQ["Universal PYQ Engine: PyMuPDF + pdfplumber + Tesseract OCR + TF-IDF"]
    ORCH --> PLAN["OR-Tools CP-SAT Planner & 48h Rescue"]
    ORCH --> RAG["Chunked RAG Tutor & 12-Section Notes Engine"]
    ORCH --> SCI["NetworkX Graph + BKT/SM-2 + Digital Twin + Scikit-Learn Lab"]
    ORCH --> RES["OpenAlex / arXiv / Crossref Discovery"]
    API --> DB[("PostgreSQL (Render) / SQLite (Local) + Alembic")]
    API --> STOR[("Local / Persistent Disk / S3 Storage")]
```

### Multi-Year PYQ Weighted Priority Formula
Historical topic rankings are computed transparently rather than treated as black-box exam predictions:

$$\text{Priority} = 100 \times \left(w_f \cdot \hat{f} + w_r \cdot r + w_m \cdot \hat{m} + w_c \cdot c + w_g \cdot (1 - \text{mastery})\right)$$

Every analytics view clearly displays sample size (papers analysed, years covered), matched vs. unclassified counts, extraction confidence, and states explicitly that historical frequency never guarantees future examination questions.

---

## Design & Integrity Guarantees

- **Zero Institutional Lock-In:** No hardcoded university, country, semester, or branch assumptions for registered accounts; an isolated Sample Engineering Workspace is available separately on Sign In.
- **Honest LLM Fallback:** When `LLM_PROVIDER=none` or no API keys are provided, deterministic pipelines and source-grounded extractive RAG operate reliably without fabricating AI responses.
- **Non-Clinical Wellbeing:** Workload balance check-ins provide scheduling suggestions only—never clinical mental health diagnoses—with opt-in consent and instant deletion controls.
- **Security & Isolation:** Per-user authorization checks, magic-byte + extension upload validation, prompt-injection sanitization, full JSON portability (`/api/auth/export`), and permanent deletion (`/api/auth/account`).

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, React Three Fiber (`Three.js` with static SVG/reduced-motion fallback), Recharts, Lucide Icons, Vitest
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, `psycopg[binary]`
- **ML & Document Processing:** Scikit-learn, NumPy, Pandas, SciPy, OR-Tools, NetworkX, PyMuPDF (`fitz`), pdfplumber, Pillow, `pytesseract`
- **Deployment:** Docker (`backend/Dockerfile` with `tesseract-ocr`), `docker-compose.yml`, Render Blueprint (`render.yaml`)

---

## Local Development Setup

### 1. Backend (`127.0.0.1:8012`)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port 8012
```

### 2. Frontend (`127.0.0.1:5173`)
```bash
cd frontend
npm install
# PowerShell:
$env:API_PROXY_TARGET="http://127.0.0.1:8012"; npm run dev -- --port 5173 --host 127.0.0.1
# Linux / macOS:
# API_PROXY_TARGET=http://127.0.0.1:8012 npm run dev -- --port 5173 --host 127.0.0.1
```

---

## Render Deployment (`render.yaml`)

This repository includes a ready-to-run **Render Blueprint** ([render.yaml](render.yaml)) provisioning:
1. **`eduvance-postgres`** — Managed PostgreSQL database
2. **`eduvance-api`** — Docker FastAPI Web Service (`alembic upgrade head` + `uvicorn` + `tesseract-ocr`)
3. **`eduvance-web`** — Vite Static Site (`npm ci && npm run build`) wired automatically to `eduvance-api` via `VITE_API_HOST`

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for optional LLM API keys (`GEMINI_API_KEY` / `OPENAI_API_KEY`) and persistent storage configuration.

---

## Automated Verification

| Suite | Command | Latest Verified Result |
|---|---|---|
| **Backend (`pytest`)** | `cd backend && pytest -v` | **14 passed**, 0 failed |
| **Frontend Build (`tsc` + `vite`)** | `cd frontend && npm run build` | Passed cleanly |
| **Frontend Tests (`vitest`)** | `cd frontend && npm test` | **4 passed**, 0 failed |

---

## Documentation Index

- [PROJECT_STATUS.md](PROJECT_STATUS.md) · [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)
- [DESIGN_AUDIT.md](DESIGN_AUDIT.md) · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) · [FRONTEND_IMPLEMENTATION.md](FRONTEND_IMPLEMENTATION.md)
- [TEST_REPORT.md](TEST_REPORT.md) · [VISUAL_QA_REPORT.md](VISUAL_QA_REPORT.md)
- [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) · [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/RESEARCH_METHODOLOGY.md](docs/RESEARCH_METHODOLOGY.md) · [docs/PRIVACY.md](docs/PRIVACY.md)

---

## License

Released under the [MIT License](LICENSE).
