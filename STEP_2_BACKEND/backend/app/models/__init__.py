"""Export all ORM models for Alembic metadata discovery."""
from app.models.academics import (
    Assignment,
    AttendanceRecord,
    Subject,
    Topic,
    TopicFormula,
    TopicPrerequisite,
    Unit,
)
from app.models.intelligence import (
    AgentExecution,
    AgentStepLog,
    AuditLog,
    BackgroundJob,
    DocumentChunk,
    KnowledgeInteraction,
    Notification,
    TutorDocument,
    WellbeingEntry,
)
from app.models.planning import FocusSession, StudyPlan, StudySession
from app.models.pyq import ExamNote, ExtractedQuestion, PYQDocument
from app.models.research import ExperimentRun, ResearchImplementation, ResearchPaper
from app.models.user import ConsentRecord, StudentProfile, User, UserPreference

__all__ = [
    "User",
    "StudentProfile",
    "ConsentRecord",
    "UserPreference",
    "Subject",
    "Unit",
    "Topic",
    "TopicPrerequisite",
    "TopicFormula",
    "AttendanceRecord",
    "Assignment",
    "PYQDocument",
    "ExtractedQuestion",
    "ExamNote",
    "StudyPlan",
    "StudySession",
    "FocusSession",
    "TutorDocument",
    "DocumentChunk",
    "KnowledgeInteraction",
    "WellbeingEntry",
    "Notification",
    "AgentExecution",
    "AgentStepLog",
    "AuditLog",
    "BackgroundJob",
    "ResearchPaper",
    "ResearchImplementation",
    "ExperimentRun",
]
