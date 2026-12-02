"""
Object storage behind a small interface.

Datasets live in a private bucket and are only served through short-lived
signed URLs: buyers never get a permanent link. Samples, previews and avatars
live in a public bucket.

Two backends, picked by STORAGE_BACKEND:
  - "supabase" (default, production): Supabase Storage REST API.
  - "local": files on disk under LOCAL_STORAGE_DIR, for tests and the
    Docker Compose dev stack. URLs point at a dev-only static route
    (see main.py); there is no signature check, so never use it in production.

Callers use the module-level functions (upload_file, download_file, ...),
so swapping the backend needs no change outside this file.
"""
from __future__ import annotations

from pathlib import Path
from typing import Protocol

import httpx

from app.core.config import settings


class StorageError(Exception):
    """A storage operation failed."""


class StorageBackend(Protocol):
    def upload(self, bucket: str, key: str, data: bytes, content_type: str) -> str: ...
    def download(self, bucket: str, key: str) -> bytes: ...
    def signed_url(self, bucket: str, key: str, expires_in: int) -> str: ...
    def delete(self, bucket: str, key: str) -> None: ...
    def public_url(self, bucket: str, key: str) -> str: ...


class SupabaseStorage:
    def _headers(self) -> dict[str, str]:
        """Service-role key: bypasses row-level security, server-side only."""
        return {
            "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
            "apikey": settings.SUPABASE_SERVICE_KEY,
        }

    def upload(self, bucket: str, key: str, data: bytes, content_type: str) -> str:
        url = f"{settings.SUPABASE_URL}/storage/v1/object/{bucket}/{key}"
        headers = {**self._headers(), "Content-Type": content_type, "x-upsert": "true"}
        response = httpx.put(url, content=data, headers=headers, timeout=60)
        if response.status_code not in (200, 201):
            raise StorageError(f"Storage upload failed: {response.status_code} {response.text}")
        return key

    def download(self, bucket: str, key: str) -> bytes:
        # Short-lived URL: just long enough to fetch the file server-side.
        response = httpx.get(self.signed_url(bucket, key, expires_in=300), timeout=60)
        if response.status_code != 200:
            raise StorageError(f"Storage download failed: {response.status_code}")
        return response.content

    def signed_url(self, bucket: str, key: str, expires_in: int) -> str:
        url = f"{settings.SUPABASE_URL}/storage/v1/object/sign/{bucket}/{key}"
        response = httpx.post(url, json={"expiresIn": expires_in}, headers=self._headers(), timeout=30)
        if response.status_code != 200:
            raise StorageError(f"Signed URL failed: {response.status_code} {response.text}")
        data = response.json()
        signed_path = data.get("signedURL") or data.get("signedUrl") or data.get("signed_url", "")
        if signed_path.startswith("/"):
            return f"{settings.SUPABASE_URL}/storage/v1{signed_path}"
        return str(signed_path)

    def delete(self, bucket: str, key: str) -> None:
        url = f"{settings.SUPABASE_URL}/storage/v1/object/{bucket}/{key}"
        httpx.delete(url, headers=self._headers(), timeout=30)

    def public_url(self, bucket: str, key: str) -> str:
        return f"{settings.SUPABASE_URL}/storage/v1/object/public/{bucket}/{key}"


class LocalStorage:
    """Files on disk. Dev and tests only."""

    URL_PREFIX = "/_storage"

    def __init__(self, root: str) -> None:
        self.root = Path(root)

    def _path(self, bucket: str, key: str) -> Path:
        path = (self.root / bucket / key).resolve()
        if not path.is_relative_to(self.root.resolve()):
            raise StorageError("Key escapes the storage root")
        return path

    def upload(self, bucket: str, key: str, data: bytes, content_type: str) -> str:
        path = self._path(bucket, key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return key

    def download(self, bucket: str, key: str) -> bytes:
        path = self._path(bucket, key)
        if not path.is_file():
            raise StorageError(f"Not found: {bucket}/{key}")
        return path.read_bytes()

    def signed_url(self, bucket: str, key: str, expires_in: int) -> str:
        return self.public_url(bucket, key)

    def delete(self, bucket: str, key: str) -> None:
        self._path(bucket, key).unlink(missing_ok=True)

    def public_url(self, bucket: str, key: str) -> str:
        return f"{settings.PUBLIC_API_URL.rstrip('/')}{self.URL_PREFIX}/{bucket}/{key}"


def get_backend() -> StorageBackend:
    if settings.STORAGE_BACKEND == "local":
        return LocalStorage(settings.LOCAL_STORAGE_DIR)
    return SupabaseStorage()


# ── Module-level API used across the app ──────────────────────────────────────

def build_storage_key(seller_id: str, dataset_id: str, filename: str) -> str:
    return f"sellers/{seller_id}/{dataset_id}/{filename}"


def upload_file(bucket: str, key: str, data: bytes, content_type: str) -> str:
    return get_backend().upload(bucket, key, data, content_type)


def download_file(bucket: str, key: str) -> bytes:
    return get_backend().download(bucket, key)


def generate_signed_url(bucket: str, key: str, expires_in: int | None = None) -> str:
    return get_backend().signed_url(bucket, key, expires_in or settings.SIGNED_URL_EXPIRY_SECONDS)


def delete_file(bucket: str, key: str) -> None:
    get_backend().delete(bucket, key)


def get_public_sample_url(key: str) -> str:
    return get_backend().public_url(settings.SUPABASE_SAMPLE_BUCKET, key)
