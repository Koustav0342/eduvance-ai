# EDUVANCE AI — System & Database Architecture

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    USERS ||--|| STUDENT_PROFILES : has
    USERS ||--|| CONSENT_RECORDS : governs
    USERS ||--|| USER_PREFERENCES : configures
    USERS ||--o{ SUBJECTS : owns
    SUBJECTS ||--o{ UNITS : contains
    UNITS ||--o{ TOPICS : contains
    TOPICS ||--o{ TOPIC_PREREQUISITES : depends_on
    TOPICS ||--o{ TOPIC_FORMULAS : defines
    SUBJECTS ||--o{ ATTENDANCE_RECORDS : tracks
    SUBJECTS ||--o{ ASSIGNMENTS : schedules
    SUBJECTS ||--o{ PYQ_DOCUMENTS : ingests
    PYQ_DOCUMENTS ||--o{ EXTRACTED_QUESTIONS : yields
    USERS ||--o{ STUDY_PLANS : generates
    STUDY_PLANS ||--o{ STUDY_SESSIONS : contains
    USERS ||--o{ FOCUS_SESSIONS : logs
    USERS ||--o{ TUTOR_DOCUMENTS : uploads
    TUTOR_DOCUMENTS ||--o{ DOCUMENT_CHUNKS : chunks
    USERS ||--o{ AGENT_EXECUTIONS : triggers
    AGENT_EXECUTIONS ||--o{ AGENT_STEP_LOGS : audits
    USERS ||--o{ RESEARCH_PAPERS : curates
    RESEARCH_PAPERS ||--o{ RESEARCH_IMPLEMENTATIONS : proposes
    USERS ||--o{ EXPERIMENT_RUNS : benchmarks
```

## 2. Security & Isolation Architecture
- **Authentication**: `bcrypt` (cost 12) password hashing + HS256 JWT access & refresh tokens.
- **Authorization**: Every query filters strictly by `current_user.id`; cross-user access returns `404`/`403`.
- **Upload Defense**: Extension allowlist + binary magic-signature verification (`%PDF-`, PNG, JPEG) + 20 MB cap + SHA-256 checksum.
- **Prompt Injection Defense**: `sanitize_untrusted_text` filters override directives (`ignore previous instructions`, `<system>`, secret-leakage prompts) before indexing or LLM context assembly.
- **Audit Trail**: Auth events, profile updates, agent orchestrations, approval decisions, and account deletions are recorded in `audit_logs`.
