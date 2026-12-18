# EDUVANCE AI — Frontend Visual & UX Audit (`DESIGN_AUDIT.md`)

**Audit Date:** 2026-12-15  
**Scope:** Complete inspection of `frontend/src/` pages, layouts, components, motion patterns, accessibility, and universal product compliance.

## 1. Existing Route & Component Inventory
- **Public & Onboarding:** `LandingPage.tsx` (`/`), `AuthPage.tsx` (`/auth`), `OnboardingPage.tsx` (`/onboarding`).
- **Workspace & Learning:** `DashboardPage.tsx` (`/dashboard`), `SyllabusPage.tsx` (`/syllabus`), `PyqPage.tsx` (`/pyq`), `ExamPrepPage.tsx` (`/exam-prep`), `TutorPage.tsx` (`/tutor`), `CognitiveMemoryPage.tsx` (`/cognitive-memory`).
- **Academic Management:** `PlannerPage.tsx` (`/planner`), `ExamRescuePage.tsx` (`/exam-rescue`), `AttendancePage.tsx` (`/attendance`), `AssignmentsPage.tsx` (`/assignments`), `FocusPage.tsx` (`/focus`), `WellbeingPage.tsx` (`/wellbeing`).
- **Intelligence & Research:** `ResearchPage.tsx` (`/research`), `KnowledgeGraphPage.tsx` (`/knowledge-graph`), `AgentCenterPage.tsx` (`/agents`), `DigitalTwinPage.tsx` (`/digital-twin`), `MlLabPage.tsx` (`/ml-lab`), `InsightsNetworkPage.tsx` (`/insights-network`).
- **Personal & System:** `ProfilePage.tsx` (`/profile`), `NotificationsPage.tsx` (`/notifications`), `SettingsPage.tsx` (`/settings`).
- **Shared Components:** `AppShell.tsx`, `CommandPalette.tsx`, `FileDropzone.tsx`, `BrandLogo.tsx`, `ui.tsx`, plus legacy visual utilities (`CursorGlow.tsx`, `LivingBackground.tsx`, `IntelligenceCore3D.tsx`).

## 2. Visual, Structural & UX Deficiencies Identified
1. **Non-Functional / Deprecated Controls:** `SettingsPage.tsx` exposed a `cursorGlow` toggle even though `CursorGlow` was removed per design restraint guidelines.
2. **Remaining Institutional Coupling:** `DashboardPage.tsx` and `SyllabusPage.tsx` contained prominent MAKAUT/ECE empty-state prompts rather than neutral universal academic wording (`Sample Curriculum Preset` belongs as an optional collapsed helper, never the primary CTA).
3. **Inconsistent Surface & Input Tokens:** Over 15 secondary pages (`TutorPage`, `PlannerPage`, `ResearchPage`, `AgentCenterPage`, `DigitalTwinPage`, `WellbeingPage`, `SyllabusPage`, `AssignmentsPage`, `AttendancePage`, `SettingsPage`, `FileDropzone`) hardcoded `#090B14`, `#0D101C`, and `border-white/10` rather than shared semantic tokens (`--edv-input`, `--edv-surface`, `--edv-border`), causing contrast inconsistencies in light mode and Recharts tooltips.
4. **Hero & Dashboard Composition:**
   - `LandingPage.tsx` used a centered single-column hero rather than an editorial asymmetrical composition pairing clear typography with an immediate interactive product preview.
   - `DashboardPage.tsx` gave equal visual weight to 4 uniform KPI tiles followed by uniform stacked cards instead of an executive Command Center hierarchy (Primary Timeline/Priorities + Mastery Progress vs. Deadlines/AI Recommendations rail).
5. **Missing Shell & Resilience Primitives:**
   - No React `ErrorBoundary` wrapping routes.
   - `AppShell.tsx` topbar lacked dynamic route breadcrumbs and crisp profile quick access.
   - `CommandPalette.tsx` used legacy group/module names mismatched with the redesigned sidebar groups.
6. **AI Tutor Experience:** `TutorPage.tsx` lacked an explicit multi-turn conversation history timeline UI, prompt suggestions, and clear separation of retrieved source chunks vs. generated explanations.

## 3. Preserved Backend Integrations
All real API routes (`/api/auth/*`, `/api/academics/*`, `/api/pyq/*`, `/api/exam-prep/*`, `/api/planning/*`, `/api/tutor/*`, `/api/research/*`, `/api/agents/*`, `/api/wellbeing/*`) and live WebSocket telemetry (`/ws/events`) remain untouched and connected.
