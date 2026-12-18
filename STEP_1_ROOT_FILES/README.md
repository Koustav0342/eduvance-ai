# EDUVANCE AI

**The Autonomous Engineering Student Intelligence & Academic Wellbeing Platform**

> *"Your Entire Engineering Journey. One Intelligent System."*

EDUVANCE AI is a research-oriented, full-stack Agentic AI operating system built for engineering students across universities, branches, semesters, and academic regulations. It unifies syllabus tracking, multi-year Previous Year Question (PYQ) intelligence, constraint-optimized study planning, 48-hour Exam Rescue triage, grounded RAG tutoring, Bayesian Knowledge Tracing, SM-2 spaced repetition, counterfactual Digital Twin simulations, live scholarly research discovery, and non-clinical workload intelligence into one modular platform deployable on Render.

---

## 1. Research Motivation & Problem Statement

Engineering students manage fragmented information across university syllabus PDFs, multi-year question papers, attendance rules, lab deadlines, and revision schedules. Existing tools are typically static CRUD trackers or ungrounded generic chatbots that lack mathematical feasibility constraints, historical question traceability, or user-approved schedule recovery.

**Research Contribution Direction:**
*An Evidence-Grounded Adaptive Academic Digital Twin with Multi-Agent Learning and Recovery Intelligence.*
Rather than claiming unprecedented novelty without a formal literature/patent survey, EDUVANCE AI contributes an integrated engineering architecture combining deterministic constraint optimization, transparent PYQ weighting, Bayesian Knowledge Tracing, counterfactual simulation, and human-in-the-loop agent orchestration.

---

## 2. System & Multi-Agent Architecture

```mermaid
flowchart TD
    U[Student / Researcher UI] -->|REST + JWT + WS/SSE| API[FastAPI Backend]
    API --> ORCH[Central Academic Intelligence Orchestrator]
    ORCH --> REG[16-Agent Registry & Permission Scopes]
    ORCH --> VAL[Evidence Validator & Human Approval Gate]
    REG --> A1[Academic / Syllabus / Attendance / Assignment Agents]
    REG --> A2[PYQ Intelligence Agent: PyMuPDF + OCR + TF-IDF]
    REG --> A3[Study Planner & 48h Exam Rescue: OR-Tools CP-SAT]
    REG --> A4[RAG Tutor Agent: Chunking + Citations + LLM Abstraction]
    REG --> A5[Knowledge Graph + BKT + SM-2 Cognitive Memory]
    REG --> A6[Research Discovery: OpenAlex / arXiv / Crossref]
    ORCH --> DB[(PostgreSQL / SQLite via SQLAlchemy + Alembic)]
    API --> STOR[(Persistent Disk / S3 Object Storage)]
```

### Registered Specialized Agents (16)
1. **Academic Intelligence Agent** (`academic_intelligence`)
2. **PYQ Intelligence Agent** (`pyq_intelligence`)
3. **Study Planning Agent** (`study_planner`)
4. **Exam Rescue Agent** (`exam_rescue`)
5. **Attendance Intelligence Agent** (`attendance_intelligence`)
6. **Assignment Management Agent** (`assignment_manager`)
7. **Academic Wellbeing Agent** (`wellbeing_radar`)
8. **Focus Management Agent** (`focus_manager`)
9. **RAG Academic Tutor Agent** (`rag_tutor`)
10. **Autonomous Academic Recovery Agent** (`autonomous_recovery`)
11. **Research Discovery Agent** (`research_discovery`)
12. **Research Paper Understanding Agent** (`research_understanding`)
13. **Research-to-Implementation Agent** (`research_implementation`)
14. **Academic Knowledge Graph Agent** (`knowledge_graph`)
15. **Cognitive Memory Agent** (`cognitive_memory`)
16. **Academic Experiment & Evidence Agent** (`experiment_evaluator`)

Every agent defines typed `AgentInput` / `AgentOutput` Pydantic schemas, tool allowlists, timeouts, retries, and database-persisted step logs (`agent_executions`, `agent_step_logs`). Schedule mutations require explicit user confirmation (`awaiting_approval`).

---

## 3. Core Pipelines & ML Methodologies

### PYQ Intelligence Pipeline
`Upload Validation (Magic Bytes + Size)` → `PyMuPDF / pdfplumber Text Extraction` → `Tesseract OCR Fallback` → `Prompt-Injection Sanitization` → `Question Segmentation & Marks Extraction` → `TF-IDF Cosine Classification` → `Exact/Semantic Similarity Clustering` → `Configurable Weighted Topic Priority`:

$$\text{Priority} = 100 \times \left(w_f \cdot \hat{f} + w_r \cdot r + w_m \cdot \hat{m} + w_c \cdot c + w_g \cdot (1 - \text{mastery})\right)$$

Every analytics view reports papers analysed, matched questions, data coverage, confidence level (`insufficient` / `preliminary` / `moderate` / `strong`), source years, and explicitly states that historical frequency never guarantees future exam questions.

### Machine Learning & Optimization Modules
- **Study Plan Optimization**: Google OR-Tools CP-SAT integer solver allocating topics and assignments within `85%` of available daily capacity (reserving 15% for breaks) while honoring prerequisite dependencies.
- **Cognitive Memory Engine**: Bayesian Knowledge Tracing (`p_init=0.20, p_learn=0.22, p_guess=0.20, p_slip=0.12`) paired with SM-2 adaptive interval scheduling (requires ≥3 retrieval attempts before declaring mastery).
- **Study Pattern Clustering (Model D)**: Scikit-learn `KMeans (k=3)` + `PCA` over real recorded focus and study sessions (requires `N >= 6` real sessions).
- **Experiment Studio**: Reproducible benchmarks (`seed=42`, 75/25 split) comparing static vs adaptive planning, frequency vs weighted PYQ ranking, rule-based vs logistic/BKT mastery, and mean vs Ridge/RandomForest duration estimation—always clearly labelled as synthetic benchmarks.

---

## 4. Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide Icons, React Router, Vitest
- **Backend**: Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, WebSockets, SSE
- **AI / ML / Docs**: Scikit-learn, NumPy, Pandas, SciPy, OR-Tools, NetworkX, PyMuPDF, pdfplumber, Pillow, pytesseract
- **Database & Storage**: PostgreSQL (`psycopg` v3) in production, SQLite for local dev/testing; Persistent Disk or S3-compatible storage
- **LLM Abstraction**: Configurable `gemini`, `openai`, `openai_compatible`, or `none` (honest deterministic/extractive fallback when API keys are omitted)

---

## 5. Local Development Setup

### Prerequisites
- Python 3.12+ (or `uv`)
- Node.js 20+ & npm
- Optional: Tesseract OCR binary on `PATH` for scanned PDF/image OCR; `GEMINI_API_KEY` or `OPENAI_API_KEY` for generative synthesis.

### 1. Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Click **Explore MAKAUT ECE Demo** on the landing/auth page to test the pre-seeded, explicitly labelled MAKAUT Sem-5 ECE workflow, or register a fresh student account.

---

## 6. Testing

### Backend Tests (`pytest`)
```bash
cd backend
python -m pytest -v
```
Covers authentication, user data isolation, upload magic-byte validation, prompt-injection sanitization, data export/deletion, deterministic attendance calculations, real PDF PYQ upload/segmentation/manual verification, OR-Tools planning, 48h Exam Rescue, Multi-Agent approval gates, RAG citations, Knowledge Graph, BKT, Digital Twin, ML Experiment Studio, and privacy cohort thresholds.

### Frontend Build & Tests (`tsc`, `vite`, `vitest`)
```bash
cd frontend
npm run build
npm test
```

---

## 7. Render Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [`render.yaml`](render.yaml) for the complete Render blueprint (`eduvance-postgres`, `eduvance-api` Docker service with persistent disk `/var/data/eduvance`, and `eduvance-web` static site).

---

## 8. Ethical Considerations & Known Limitations

- **No Mental Health Diagnosis**: Academic Pressure Radar computes non-clinical workload indicators only and never diagnoses depression, anxiety, or clinical conditions.
- **No Exam Predictions**: PYQ analytics report historical emphasis only.
- **Research Data Privacy**: Cohort analytics require explicit opt-in consent and suppress output when `cohort_size < 3`.
- **LLM Dependency**: When `LLM_PROVIDER=none` or keys are unset, RAG tutoring and orchestration run in honest deterministic/extractive mode without fabricating AI outputs.
- **OCR Host Dependency**: Scanned PDFs/images require the `tesseract-ocr` binary (installed automatically in `backend/Dockerfile` for Render).
