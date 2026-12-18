"""Application configuration loaded securely from environment variables."""
from __future__ import annotations

import os
import secrets
from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "EDUVANCE AI"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"
    DEBUG: bool = False

    # Security
    SECRET_KEY: str = os.environ.get("SECRET_KEY") or secrets.token_urlsafe(48)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    CORS_ORIGIN_REGEX: str = ""

    # Database
    DATABASE_URL: str = "sqlite:///./eduvance.db"

    # LLM Provider
    LLM_PROVIDER: str = "none"  # gemini | openai | openai_compatible | none
    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    LLM_MODEL: str = "gemini-2.5-flash"
    LLM_BASE_URL: str = ""
    LLM_TIMEOUT_SECONDS: int = 45
    LLM_MAX_RETRIES: int = 2

    # Embeddings
    EMBEDDING_PROVIDER: str = "local_lsa"  # local_lsa | gemini | openai
    EMBEDDING_MODEL: str = "text-embedding-004"

    # Storage
    STORAGE_PROVIDER: str = "local"  # local | s3
    LOCAL_STORAGE_DIR: str = "./storage"
    MAX_UPLOAD_SIZE_MB: int = 20
    STORAGE_BUCKET: str = ""
    STORAGE_ENDPOINT_URL: str = ""
    STORAGE_ACCESS_KEY: str = ""
    STORAGE_SECRET_KEY: str = ""
    STORAGE_REGION: str = "auto"

    # Scholarly APIs
    SCHOLAR_CONTACT_EMAIL: str = "research@eduvance.example.org"
    SEMANTIC_SCHOLAR_API_KEY: str = ""

    # Rate Limiting
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 120
    AUTH_RATE_LIMIT_PER_MINUTE: int = 20

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    @property
    def normalized_database_url(self) -> str:
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://") :]
        if url.startswith("postgresql://") and "+psycopg" not in url:
            return "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    @property
    def cors_origin_list(self) -> List[str]:
        raw = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        return raw or ["http://localhost:5173"]

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @field_validator("LLM_PROVIDER")
    @classmethod
    def validate_llm_provider(cls, v: str) -> str:
        allowed = {"gemini", "openai", "openai_compatible", "none", ""}
        val = (v or "none").strip().lower()
        return val if val in allowed else "none"


@lru_cache
def get_settings() -> Settings:
    return Settings()
