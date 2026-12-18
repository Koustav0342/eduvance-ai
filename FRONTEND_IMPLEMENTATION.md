# EDUVANCE AI — Frontend Engineering Implementation (`FRONTEND_IMPLEMENTATION.md`)

**Visual System:** `EDUVANCE — INTELLIGENCE IN MOTION`  
**Stack:** React 18 · TypeScript · Tailwind CSS · Framer Motion (`reducedMotion="user"`) · Recharts · Lucide React · Vite

## 1. Architecture & Resilience
- **Global Error Boundary:** [ErrorBoundary.tsx](frontend/src/components/ErrorBoundary.tsx) wraps the application root in [App.tsx](frontend/src/App.tsx) with workspace reload recovery.
- **Design System & Semantic Themes:** [index.css](frontend/src/index.css) defines dedicated dark (`#090B12` / `#0E111B` / `#141927`, accents `#8B7CFF` & `#56C7F2`) and editorial light (`#FAFBFD` / `#FFFFFF` / `#F1F4F9`, accent `#635BFF`) tokens, backed by typography in [index.html](frontend/index.html) (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`) and motion tokens in [motion.ts](frontend/src/lib/motion.ts) (`140–280ms`, zero particle overlays or cursor-glow gimmicks).
- **Reusable Primitives:** [ui.tsx](frontend/src/components/ui.tsx) provides `Card`, `Breadcrumbs`, `PageHeader`, `Badge`, `StatusPill`, `Tabs`, `Button`, `StatTile`, `EmptyState`, `ErrorBanner`, `LoadingBlock`, and `SkeletonCard`.

## 2. Shell, Landing, Onboarding & Modules
- **Application Shell ([AppShell.tsx](frontend/src/components/AppShell.tsx)) & Command Palette ([CommandPalette.tsx](frontend/src/components/CommandPalette.tsx)):** Grouped navigation (`Workspace`, `Academic Management`, `Intelligence`, `Personal`), dynamic breadcrumbs, keyboard command search (`Ctrl+K`), responsive mobile drawer, theme toggle, Web Audio feedback toggle, and notifications/profile access.
- **Editorial Landing Page ([LandingPage.tsx](frontend/src/pages/LandingPage.tsx)):** Asymmetric two-column hero pairing editorial typography with an interactive multi-tabbed platform preview (`Command Center`, `PYQ Studio`, `AI Tutor & Notes`, `Research & Twin`), followed by 15 distinct sections covering universal compatibility, PYQ Intelligence, AI Tutor, Notes Studio, Adaptive Planner, Research Lab, Knowledge Graph, Multi-Agent Orchestration, Digital Twin, Privacy/Wellbeing, FAQ, and footer.
- **Universal Context ([OnboardingPage.tsx](frontend/src/pages/OnboardingPage.tsx), [ProfilePage.tsx](frontend/src/pages/ProfilePage.tsx)):** Institution-independent configuration (`country`, `education_level`, `institution_type`, `university`, `programme`, `department`, `regulation`, `term_system`, `academic_year`, `semester`, `marking_scheme`, `academic_language`) with zero hardcoded MAKAUT/ECE assumptions.
- **Executive Command Center ([DashboardPage.tsx](frontend/src/pages/DashboardPage.tsx)):** 8/4 asymmetric grid separating Today's Study Timeline & Course Completion/Attendance Standing from the AI Priority Queue, Exam Horizon & Deadlines, Workload Balance, and Orchestrator Telemetry.
- **Redesigned Workspaces:**
  - **PYQ Studio ([PyqPage.tsx](frontend/src/pages/PyqPage.tsx)):** 8-tab analysis workspace (`Overview`, `Extracted Questions` with live filters & verification, `Topics & Priority`, `Repetition`, `Yearly Trends`, `Marks & Bloom`, `Syllabus Mapping`, `Source Documents`) plus CSV/JSON export.
  - **AI Tutor ([TutorPage.tsx](frontend/src/pages/TutorPage.tsx)):** Source document library, multi-turn conversation history, subject/mode/language filters, quick follow-up chips, and citation cards.
  - **My Learning ([SyllabusPage.tsx](frontend/src/pages/SyllabusPage.tsx)), Notes Studio ([ExamPrepPage.tsx](frontend/src/pages/ExamPrepPage.tsx)), Knowledge Graph ([KnowledgeGraphPage.tsx](frontend/src/pages/KnowledgeGraphPage.tsx)), Settings ([SettingsPage.tsx](frontend/src/pages/SettingsPage.tsx)):** Normalized to shared `--edv-*` tokens and neutral universal wording.
