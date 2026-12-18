"""Pytest fixtures with isolated temporary SQLite database and FastAPI TestClient."""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Configure isolated test environment BEFORE importing app modules
_tmp_dir = tempfile.mkdtemp(prefix="eduvance_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_tmp_dir) / 'test_eduvance.db'}"
os.environ["LOCAL_STORAGE_DIR"] = str(Path(_tmp_dir) / "storage")
os.environ["LLM_PROVIDER"] = "none"
os.environ["SECRET_KEY"] = "test-secret-key-for-eduvance-pytest-suite-only"

from app.core.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


def register_and_get_headers(client: TestClient, email: str, name: str = "Test Student") -> dict:
    resp = client.post(
        "/api/auth/register",
        json={"email": email, "full_name": name, "password": "StrongPassword123!"},
    )
    if resp.status_code == 409:
        resp = client.post(
            "/api/auth/login",
            json={"email": email, "password": "StrongPassword123!"},
        )
    assert resp.status_code in (200, 201), resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
