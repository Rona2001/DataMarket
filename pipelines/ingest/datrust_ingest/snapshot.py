"""
A mirror of the pinned raw files, so a fresh clone can reproduce the exact data
even after publishers revise theirs.

  pack   -> one tar.gz holding every pinned raw file (as <id>/<sha256>), the
            lock entries, and ATTRIBUTION.md (all licences require attribution;
            ODbL also requires its notice to travel with the data). Files are
            redistributed byte for byte, unmodified.
  mirror -> snapshot.json names the published archive and its own sha256.
            Members are read in memory and accepted only if their content
            hashes to the pinned value: nothing is extracted to disk by path.
"""
from __future__ import annotations

import gzip
import io
import json
import tarfile
from dataclasses import dataclass
from pathlib import Path

import httpx

from datrust_ingest.fetch import USER_AGENT, FetchError, Lockfile, SnapshotError, sha256_of
from datrust_ingest.manifest import Manifest


@dataclass(frozen=True)
class SnapshotRef:
    url: str
    sha256: str
    created_at: str

    @classmethod
    def load(cls, path: Path) -> SnapshotRef | None:
        if not path.exists():
            return None
        data = json.loads(path.read_text(encoding="utf-8"))
        return cls(url=data["url"], sha256=data["sha256"], created_at=data["created_at"])

    def save(self, path: Path) -> None:
        path.write_text(json.dumps(vars(self), indent=2) + "\n", encoding="utf-8")


def attribution(manifest: Manifest, lock: Lockfile) -> str:
    lines = [
        "# Attribution",
        "",
        "Unmodified copies of public datasets, redistributed for reproducibility.",
        "Each file keeps its original licence. Fetch date = date of the copy.",
        "",
    ]
    for source in manifest.sources:
        entry = lock.entries.get(source.id)
        if entry is None:
            continue
        lines += [
            f"## {source.title}",
            f"- Producer: {source.publisher}",
            f"- Source: {source.source_url}",
            f"- Licence: {source.license.name} ({source.license.url})",
            f"- Fetched: {entry.fetched_at} from {entry.url}",
            f"- File in archive: `{source.id}/{entry.sha256}` (sha256 {entry.sha256})",
            "",
        ]
    return "\n".join(lines)


def pack(manifest: Manifest, lock: Lockfile, raw_dir: Path, out: Path) -> str:
    """Write the archive and return its sha256. Fails if any pinned file is not cached."""
    buffer = io.BytesIO()
    # Deterministic: dated by the newest pinned fetch, gzip mtime zeroed, members sorted by
    # manifest order with mtime 0. Same pins in -> same archive bytes (and sha256) out.
    created = max((e.fetched_at for e in lock.entries.values()), default="")
    with gzip.GzipFile(fileobj=buffer, mode="wb", mtime=0) as gz, tarfile.open(fileobj=gz, mode="w") as tar:
        for source in manifest.sources:
            entry = lock.entries.get(source.id)
            if entry is None:
                raise SnapshotError(f"{source.id}: not pinned; run the pipeline first")
            path = raw_dir / source.id / entry.sha256
            if not path.is_file() or sha256_of(path.read_bytes()) != entry.sha256:
                raise SnapshotError(f"{source.id}: pinned file missing or altered in {path.parent}")
            _add(tar, f"{source.id}/{entry.sha256}", path.read_bytes())
        _add(tar, "lock.json", json.dumps({k: vars(v) for k, v in lock.entries.items()}, indent=2).encode())
        _add(tar, "ATTRIBUTION.md", attribution(manifest, lock).encode())
        _add(tar, "SNAPSHOT.json", json.dumps({"created_at": created}).encode())
    data = buffer.getvalue()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    return sha256_of(data)


def _add(tar: tarfile.TarFile, name: str, data: bytes) -> None:
    info = tarfile.TarInfo(name)
    info.size = len(data)
    info.mtime = 0  # stable archive bytes for identical inputs
    tar.addfile(info, io.BytesIO(data))


class Mirror:
    """Lazily downloads the archive once per run and serves pinned members from it."""

    def __init__(self, ref: SnapshotRef, cache_dir: Path, client: httpx.Client | None = None) -> None:
        self.ref = ref
        self.cache = cache_dir / f"{ref.sha256}.tar.gz"
        self.client = client
        self._archive: bytes | None = None

    def get(self, source_id: str, sha256: str) -> bytes:
        archive = self._load()
        with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tar:
            try:
                member = tar.getmember(f"{source_id}/{sha256}")
            except KeyError as exc:
                raise SnapshotError(f"{source_id}: pinned file {sha256[:12]} is not in the snapshot") from exc
            if not member.isfile():
                raise SnapshotError(f"{source_id}: snapshot member is not a regular file")
            extracted = tar.extractfile(member)
            data = extracted.read() if extracted else b""
        if sha256_of(data) != sha256:
            raise SnapshotError(f"{source_id}: snapshot member does not match its pinned hash")
        return data

    def _load(self) -> bytes:
        if self._archive is not None:
            return self._archive
        if self.cache.is_file() and sha256_of(self.cache.read_bytes()) == self.ref.sha256:
            self._archive = self.cache.read_bytes()
            return self._archive
        owns = self.client is None
        http = self.client or httpx.Client(timeout=300, follow_redirects=True, headers={"User-Agent": USER_AGENT})
        try:
            response = http.get(self.ref.url)
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise FetchError(f"snapshot download failed ({self.ref.url}): {exc}") from exc
        finally:
            if owns:
                http.close()
        if sha256_of(response.content) != self.ref.sha256:
            raise SnapshotError("snapshot archive does not match snapshot.json (corrupt or replaced)")
        self.cache.parent.mkdir(parents=True, exist_ok=True)
        self.cache.write_bytes(response.content)
        self._archive = response.content
        return self._archive
