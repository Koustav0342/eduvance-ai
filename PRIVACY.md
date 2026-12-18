# EDUVANCE AI — Privacy, Consent & Non-Clinical Ethics

## 1. User Data Isolation
- Every academic record (subjects, PYQs, extracted questions, study plans, focus sessions, notes, agent executions) is strictly scoped by `user_id`.
- Cross-user queries or deletions return HTTP 404/403.

## 2. Uploaded Document Security
- File extensions and binary magic signatures (`%PDF-`, PNG, JPEG, DOCX `PK\x03\x04`) are validated server-side before saving to persistent disk or S3-compatible object storage.
- `sanitize_untrusted_text` filters prompt-injection directives out of uploaded documents before indexing or passing excerpts to LLM providers.

## 3. Informed Consent & Cohort Thresholds
- Research Network participation (`research_network_opt_in`), Wellbeing Radar (`wellbeing_radar_opt_in`), and ML personalization (`ml_personalization_opt_in`) are independently controllable in Settings.
- Engineering Student Insights Network suppresses cohort aggregates unless at least 3 explicitly consented students are present (`MIN_COHORT_SIZE = 3`).

## 4. Non-Clinical Commitment
- Academic Pressure Radar computes schedule-load indicators only. It never diagnoses mental health or medical conditions.

## 5. Data Portability & Erasure
- `GET /api/auth/export` downloads a complete JSON snapshot of your academic records.
- `DELETE /api/auth/account` permanently deletes your account and cascade-deletes all owned records.
