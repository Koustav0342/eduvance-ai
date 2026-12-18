"""Persistent file and object storage abstraction (local persistent disk or S3-compatible)."""
from __future__ import annotations

import uuid
from pathlib import Path
from typing import Protocol

from app.core.config import get_settings
from app.core.security import sanitize_filename

settings = get_settings()


class StorageBackend(Protocol):
    def save_bytes(self, user_id: int, category: str, filename: str, data: bytes) -> str: ...
    def read_bytes(self, storage_key: str) -> bytes: ...
    def delete(self, storage_key: str) -> None: ...


class LocalPersistentStorage:
    def __init__(self, base_dir: str) -> None:
        self.base_path = Path(base_dir).resolve()
        self.base_path.mkdir(parents=True, exist_ok=True)

    def _resolve(self, storage_key: str) -> Path:
        target = (self.base_path / storage_key).resolve()
        if not str(target).startswith(str(self.base_path)):
            raise ValueError("Invalid storage key path traversal attempt.")
        return target

    def save_bytes(self, user_id: int, category: str, filename: str, data: bytes) -> str:
        safe = sanitize_filename(filename)
        key = f"user_{user_id}/{category}/{uuid.uuid4().hex}_{safe}"
        path = self._resolve(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return key

    def read_bytes(self, storage_key: str) -> bytes:
        path = self._resolve(storage_key)
        if not path.exists():
            raise FileNotFoundError(f"Stored file not found: {storage_key}")
        return path.read_bytes()

    def delete(self, storage_key: str) -> None:
        path = self._resolve(storage_key)
        if path.exists():
            path.unlink()


class S3ObjectStorage:
    def __init__(self) -> None:
        import boto3

        self.bucket = settings.STORAGE_BUCKET
        self.client = boto3.client(
            "s3",
            endpoint_url=settings.STORAGE_ENDPOINT_URL or None,
            aws_access_key_id=settings.STORAGE_ACCESS_KEY or None,
            aws_secret_access_key=settings.STORAGE_SECRET_KEY or None,
            region_name=settings.STORAGE_REGION or "auto",
        )

    def save_bytes(self, user_id: int, category: str, filename: str, data: bytes) -> str:
        safe = sanitize_filename(filename)
        key = f"user_{user_id}/{category}/{uuid.uuid4().hex}_{safe}"
        self.client.put_object(Bucket=self.bucket, Key=key, Body=data)
        return key

    def read_bytes(self, storage_key: str) -> bytes:
        resp = self.client.get_object(Bucket=self.bucket, Key=storage_key)
        return resp["Body"].read()

    def delete(self, storage_key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=storage_key)


def get_storage() -> StorageBackend:
    if settings.STORAGE_PROVIDER == "s3" and settings.STORAGE_BUCKET:
        return S3ObjectStorage()
    return LocalPersistentStorage(settings.LOCAL_STORAGE_DIR)
