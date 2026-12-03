"""
Fetch raw bytes and pin them.

sources.lock.json records, per source, the sha256 of the exact bytes the
pipeline used. Cached files are reused when their hash matches the lock, so a
re-run is offline and byte-identical. When a publisher revises its data the
fresh download no longer matches: the run stops with LockMismatch rather than
silently changing every downstream number (profiles, cards, eval answers).
Re-pinning is an explicit choice: --update-lock.

With a mirror (see snapshot.py), a changed or unreachable publisher falls back
to the pinned copy in the published snapshot, so a fresh clone still
reproduces the exact data. prefer="snapshot" skips publishers entirely (CI).
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal, Protocol

import httpx

from datrust_ingest.manifest import Source

USER_AGENT = "datrust-ingest/0.1 (open-data research pipeline)"


class LockMismatch(RuntimeError):
    """Downloaded bytes differ from the pinned snapshot."""


class FetchError(RuntimeError):
    """The source could not be downloaded."""


class SnapshotError(RuntimeError):
    """The mirror archive is missing, corrupt or does not hold the pinned file."""


class MirrorLike(Protocol):
    def get(self, source_id: str, sha256: str) -> bytes: ...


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
    from_mirror: bool = False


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
    mirror: MirrorLike | None = None,
    prefer: Literal["publisher", "snapshot"] = "publisher",
) -> Fetched:
    """Return the pinned raw file for `source`, downloading it only when needed."""
    pinned = lock.entries.get(source.id)
    if pinned and pinned.url != source.url:
        pinned = None  # the manifest URL changed: the old pin no longer applies
    source_dir = raw_dir / source.id
    if pinned and not update_lock:
        cached = source_dir / pinned.sha256
        if cached.is_file() and sha256_of(cached.read_bytes()) == pinned.sha256:
            return Fetched(cached, pinned.sha256, from_cache=True)
    if offline:
        raise FetchError(f"{source.id}: not in the local cache and --offline is set")

    if prefer == "snapshot" and not update_lock:
        if pinned is None or mirror is None:
            raise FetchError(f"{source.id}: snapshot mode needs a pinned entry and a snapshot.json")
        return _store(source_dir, mirror.get(source.id, pinned.sha256), pinned.sha256, from_mirror=True)

    try:
        data = _download(source.url, client)
    except FetchError:
        if pinned and mirror and not update_lock:
            return _store(source_dir, mirror.get(source.id, pinned.sha256), pinned.sha256, from_mirror=True)
        raise
    digest = sha256_of(data)
    if pinned and digest != pinned.sha256 and not update_lock:
        if mirror is not None:
            try:
                return _store(source_dir, mirror.get(source.id, pinned.sha256), pinned.sha256, from_mirror=True)
            except SnapshotError as exc:
                raise LockMismatch(f"{source.id}: publisher data changed and the snapshot cannot serve the pin ({exc})") from exc
        raise LockMismatch(
            f"{source.id}: publisher data changed (pinned {pinned.sha256[:12]}, got {digest[:12]}). "
            "Review, then re-pin with --update-lock."
        )
    fetched = _store(source_dir, data, digest, from_mirror=False)
    if not pinned or pinned.sha256 != digest:
        # New pin (first fetch, URL change or --update-lock with new bytes). A download that
        # matches the existing pin leaves the entry untouched: fetched_at dates the snapshot
        # and drives timeliness, so it must not move just because a cache was rebuilt.
        lock.entries[source.id] = LockEntry(
            url=source.url, sha256=digest, bytes=len(data), fetched_at=datetime.now(UTC).isoformat(timespec="seconds")
        )
    return fetched


def _store(source_dir: Path, data: bytes, digest: str, *, from_mirror: bool) -> Fetched:
    source_dir.mkdir(parents=True, exist_ok=True)
    path = source_dir / digest
    path.write_bytes(data)
    return Fetched(path, digest, from_cache=False, from_mirror=from_mirror)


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
