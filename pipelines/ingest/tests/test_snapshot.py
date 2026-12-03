"""The snapshot mirror: a fresh clone reproduces the pinned bytes even after publishers change theirs."""
import io
import tarfile
from collections.abc import Callable
from pathlib import Path

import httpx
import pytest
from datrust_ingest.fetch import FetchError, Lockfile, LockMismatch, SnapshotError, fetch, sha256_of
from datrust_ingest.manifest import Manifest
from datrust_ingest.pipeline import Layout, run_source
from datrust_ingest.snapshot import Mirror, SnapshotRef, pack

ClientFactory = Callable[[], tuple[httpx.Client, list[str]]]
SNAPSHOT_URL = "https://mirror.test/snapshot.tar.gz"


@pytest.fixture
def pinned(tmp_path: Path, manifest: Manifest, make_client: ClientFactory) -> tuple[Lockfile, Path]:
    """Pin every fixture source once (the maintainer's original run)."""
    lock = Lockfile(tmp_path / "lock.json")
    client, _ = make_client()
    for source in manifest.sources:
        fetch(source, tmp_path / "raw", lock, client=client)
    return lock, tmp_path / "raw"


@pytest.fixture
def archive(tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path]) -> tuple[bytes, SnapshotRef]:
    lock, raw = pinned
    out = tmp_path / "snap.tar.gz"
    digest = pack(manifest, lock, raw, out)
    return out.read_bytes(), SnapshotRef(url=SNAPSHOT_URL, sha256=digest, created_at="2026-12-03")


def mirror_client(served: dict[str, bytes], archive_bytes: bytes) -> tuple[httpx.Client, list[str]]:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        if str(request.url) == SNAPSHOT_URL:
            return httpx.Response(200, content=archive_bytes)
        body = served.get(request.url.path)
        return httpx.Response(200, content=body) if body is not None else httpx.Response(404)

    return httpx.Client(transport=httpx.MockTransport(handler)), calls


def test_pack_holds_every_pinned_file_and_the_attribution(
    archive: tuple[bytes, SnapshotRef], pinned: tuple[Lockfile, Path], manifest: Manifest
) -> None:
    lock, _ = pinned
    with tarfile.open(fileobj=io.BytesIO(archive[0]), mode="r:gz") as tar:
        names = set(tar.getnames())
        attribution = tar.extractfile("ATTRIBUTION.md").read().decode()  # type: ignore[union-attr]
    assert {f"{s.id}/{lock.entries[s.id].sha256}" for s in manifest.sources} <= names
    assert {"lock.json", "ATTRIBUTION.md", "SNAPSHOT.json"} <= names
    assert "CC BY 4.0" in attribution and "https://example.test" in attribution


def test_pack_is_byte_stable_for_the_same_inputs(
    tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path]
) -> None:
    lock, raw = pinned
    a = pack(manifest, lock, raw, tmp_path / "a.tar.gz")
    b = pack(manifest, lock, raw, tmp_path / "b.tar.gz")
    assert a == b
    assert (tmp_path / "a.tar.gz").read_bytes() == (tmp_path / "b.tar.gz").read_bytes()


def test_fresh_clone_after_publisher_revision_reproduces_the_pin_from_the_snapshot(
    tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path],
    archive: tuple[bytes, SnapshotRef], served: dict[str, bytes],
) -> None:
    lock, _ = pinned
    lock.save()
    served["/fr.csv"] += b"2024;Corse;5000,0;{}\n"  # the publisher revised its file
    client, calls = mirror_client(served, archive[0])
    clone = Layout(tmp_path / "clone")  # empty cache: a new machine
    mirror = Mirror(archive[1], clone.raw / "_snapshot", client=client)

    result = run_source(manifest.get("frcsv"), clone, Lockfile(tmp_path / "lock.json"), client=client, mirror=mirror)
    assert result.ok and result.from_mirror
    assert result.card and result.card["provenance"]["sha256"] == lock.entries["frcsv"].sha256
    assert result.card["row_count"] == 3  # the pinned rows, not the revised file
    assert calls == ["https://example.test/fr.csv", SNAPSHOT_URL]


def test_snapshot_mode_never_calls_publishers_and_downloads_the_archive_once(
    tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path],
    archive: tuple[bytes, SnapshotRef], served: dict[str, bytes],
) -> None:
    lock, _ = pinned
    client, calls = mirror_client(served, archive[0])
    mirror = Mirror(archive[1], tmp_path / "clone" / "_snapshot", client=client)
    for source in manifest.sources:
        got = fetch(source, tmp_path / "clone", lock, client=client, mirror=mirror, prefer="snapshot")
        assert got.from_mirror and sha256_of(got.path.read_bytes()) == lock.entries[source.id].sha256
    assert calls == [SNAPSHOT_URL]


def test_unreachable_publisher_falls_back_to_the_snapshot(
    tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path],
    archive: tuple[bytes, SnapshotRef], served: dict[str, bytes],
) -> None:
    lock, _ = pinned
    served.pop("/wb.json")  # publisher returns 404
    client, _ = mirror_client(served, archive[0])
    mirror = Mirror(archive[1], tmp_path / "clone" / "_snapshot", client=client)
    got = fetch(manifest.get("wb"), tmp_path / "clone", lock, client=client, mirror=mirror)
    assert got.from_mirror


def test_tampered_archive_is_refused(
    tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path], archive: tuple[bytes, SnapshotRef],
    served: dict[str, bytes],
) -> None:
    lock, _ = pinned
    client, _ = mirror_client(served, archive[0] + b"x")
    mirror = Mirror(archive[1], tmp_path / "clone" / "_snapshot", client=client)
    with pytest.raises(SnapshotError, match="does not match snapshot.json"):
        fetch(manifest.get("wb"), tmp_path / "clone", lock, client=client, mirror=mirror, prefer="snapshot")


def test_revision_not_in_snapshot_is_still_a_lock_mismatch(
    tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path], served: dict[str, bytes],
) -> None:
    lock, raw = pinned
    other = Manifest(sources=[manifest.get("wb")])  # snapshot without frcsv
    out = tmp_path / "partial.tar.gz"
    ref = SnapshotRef(url=SNAPSHOT_URL, sha256=pack(other, lock, raw, out), created_at="x")
    served["/fr.csv"] += b"2024;Corse;5000,0;{}\n"
    client, _ = mirror_client(served, out.read_bytes())
    mirror = Mirror(ref, tmp_path / "clone" / "_snapshot", client=client)
    with pytest.raises(LockMismatch, match="snapshot cannot serve the pin"):
        fetch(manifest.get("frcsv"), tmp_path / "clone", lock, client=client, mirror=mirror)


def test_snapshot_mode_without_reference_fails_clearly(
    tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path],
) -> None:
    lock, _ = pinned
    with pytest.raises(FetchError, match="snapshot mode needs"):
        fetch(manifest.get("wb"), tmp_path / "clone", lock, prefer="snapshot")


def test_pack_refuses_missing_pinned_file(
    tmp_path: Path, manifest: Manifest, pinned: tuple[Lockfile, Path],
) -> None:
    lock, raw = pinned
    (raw / "wb" / lock.entries["wb"].sha256).unlink()
    with pytest.raises(SnapshotError, match="missing or altered"):
        pack(manifest, lock, raw, tmp_path / "x.tar.gz")
