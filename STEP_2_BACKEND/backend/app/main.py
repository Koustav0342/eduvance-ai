"""EDUVANCE AI — FastAPI Application Entrypoint."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.routes import academics, agents, auth, exam_prep, planning, pyq, research, tutor, wellbeing
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.logging import configure_logging, logger
from app.services.document_proc import is_tesseract_available
from app.services.llm_provider import llm_service

settings = get_settings()
configure_logging()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting %s v%s (%s)", settings.APP_NAME, settings.APP_VERSION, settings.APP_ENV)
    # Ensure tables exist if running without prior Alembic step in local dev/testing
    Base.metadata.create_all(bind=engine)
    yield
    logger.info("Shutting down %s", settings.APP_NAME)


app = FastAPI(
    title="EDUVANCE AI API",
    version=settings.APP_VERSION,
    description="The Autonomous Engineering Student Intelligence, Multi-Agent & Research Platform.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def safe_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled server exception: %s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal error occurred while processing your request."},
    )


@app.get("/health", tags=["Health"])
def health_check():
    db_ok = False
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
            db_ok = True
    except Exception:
        db_ok = False

    llm_st = llm_service.status()
    return {
        "status": "healthy" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database": "connected" if db_ok else "unavailable",
        "storage_provider": settings.STORAGE_PROVIDER,
        "llm_provider": llm_st["provider"],
        "llm_configured": llm_st["configured"],
        "ocr_tesseract_available": is_tesseract_available(),
    }


app.include_router(auth.router)
app.include_router(academics.router)
app.include_router(pyq.router)
app.include_router(exam_prep.router)
app.include_router(planning.router)
app.include_router(agents.router)
app.include_router(tutor.router)
app.include_router(research.router)
app.include_router(wellbeing.router)
