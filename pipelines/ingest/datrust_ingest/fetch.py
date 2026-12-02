"""
Fetch raw bytes and pin them.

sources.lock.json records, per source, the sha256 of the exact bytes the
pipeline used. Cached files are reused when their hash matches the lock, so a
re-run is offline and byte-identical. When a publisher revises its data the
fresh download no longer matches: the run stops with LockMismatch rather than
silently changing every downstream number (profiles, cards, eval answers).
Re-pinning is an explicit choice: --update-lock.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import httpx

from datrust_ingest.manifest import Source

USER_AGENT = "datrust-ingest/0.1 (open-data research pipeline)"


class LockMismatch(RuntimeError):
    """Downloaded bytes differ from the pinned snapshot."""


class FetchError(RuntimeError):
    """The source could not be downloaded."""


@dataclass(frozen=True)
class LockEntry:
    url: str
    sha256: str
    bytes: int
    fetched_at: str


@dataclass(frozen=True)
class Fetched:
    path: Path
    sha256: str
    from_cache: bool


class Lockfile:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.entries: dict[str, LockEntry] = {}
        if path.exists():
            raw = json.loads(path.read_text(encoding="utf-8"))
            self.entries = {k: LockEntry(**v) for k, v in raw.items()}

    def save(self) -> None:
        data = {k: vars(v) for k, v in sorted(self.entries.items())}
        self.path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def sha256_of(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def fetch(
    source: Source,
    raw_dir: Path,
    lock: Lockfile,
    *,
    update_lock: bool = False,
    offline: bool = False,
    client: httpx.Client | None = None,
) -> Fetched:
    """Return the pinned raw file for `source`, downloading it only when needed."""
    pinned = lock.entries.get(source.id)
    source_dir = raw_dir / source.id
    if pinned and pinned.url == source.url and not update_lock:
        cached = source_dir / pinned.sha256
        if cached.is_file() and sha256_of(cached.read_bytes()) == pinned.sha256:
            return Fetched(cached, pinned.sha256, from_cache=True)
    if offline:
        raise FetchError(f"{source.id}: not in the local cache and --offline is set")

    data = _download(source.url, client)
    digest = sha256_of(data)
    if pinned and pinned.url == source.url and digest != pinned.sha256 and not update_lock:
        raise LockMismatch(
            f"{source.id}: publisher data changed (pinned {pinned.sha256[:12]}, got {digest[:12]}). "
            "Review, then re-pin with --update-lock."
        )
    source_dir.mkdir(parents=True, exist_ok=True)
    path = source_dir / digest
    path.write_bytes(data)
    lock.entries[source.id] = LockEntry(
        url=source.url, sha256=digest, bytes=len(data), fetched_at=datetime.now(UTC).isoformat(timespec="seconds")
    )
    return Fetched(path, digest, from_cache=False)


def _download(url: str, client: httpx.Client | None) -> bytes:
    owns_client = client is None
    http = client or httpx.Client(timeout=120, follow_redirects=True, headers={"User-Agent": USER_AGENT})
    try:
        response = http.get(url)
        response.raise_for_status()
        return response.content
    except httpx.HTTPError as exc:
        raise FetchError(f"download failed for {url}: {exc}") from exc
    finally:
        if owns_client:
            http.close()
