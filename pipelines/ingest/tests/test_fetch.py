from collections.abc import Callable
from pathlib import Path

import httpx
import pytest
from datrust_ingest.fetch import FetchError, Lockfile, LockMismatch, fetch, sha256_of
from datrust_ingest.manifest import Source

ClientFactory = Callable[[], tuple[httpx.Client, list[str]]]


def test_first_fetch_pins_then_reuses_cache_without_network(
    tmp_path: Path, sdmx_source: Source, make_client: ClientFactory
) -> None:
    lock = Lockfile(tmp_path / "lock.json")
    client, calls = make_client()
    first = fetch(sdmx_source, tmp_path / "raw", lock, client=client)
    assert not first.from_cache and calls == ["/sdmx.csv"]
    assert lock.entries["sdmx"].sha256 == first.sha256 == sha256_of(first.path.read_bytes())

    lock.save()
    reloaded = Lockfile(tmp_path / "lock.json")
    second = fetch(sdmx_source, tmp_path / "raw", reloaded, client=client)
    assert second.from_cache and second.sha256 == first.sha256
    assert calls == ["/sdmx.csv"]  # no second request


def test_publisher_update_stops_the_run_until_repinned(
    tmp_path: Path, sdmx_source: Source, make_client: ClientFactory, served: dict[str, bytes]
) -> None:
    lock = Lockfile(tmp_path / "lock.json")
    client, _ = make_client()
    original = fetch(sdmx_source, tmp_path / "raw", lock, client=client)

    served["/sdmx.csv"] += b"ESTAT:UNE_RT_M(1.0),x,M,SA,TOTAL,PC_ACT,T,DE,2024-01,3.0,,\n"
    (tmp_path / "raw" / "sdmx" / original.sha256).unlink()  # cache gone: must download again
    with pytest.raises(LockMismatch, match="publisher data changed"):
        fetch(sdmx_source, tmp_path / "raw", lock, client=client)
    assert lock.entries["sdmx"].sha256 == original.sha256  # pin unchanged

    repinned = fetch(sdmx_source, tmp_path / "raw", lock, client=client, update_lock=True)
    assert repinned.sha256 != original.sha256
    assert lock.entries["sdmx"].sha256 == repinned.sha256


def test_offline_without_cache_fails_clearly(tmp_path: Path, sdmx_source: Source) -> None:
    with pytest.raises(FetchError, match="--offline"):
        fetch(sdmx_source, tmp_path / "raw", Lockfile(tmp_path / "lock.json"), offline=True)


def test_http_error_is_a_fetch_error(tmp_path: Path, sdmx_source: Source, make_client: ClientFactory) -> None:
    source = sdmx_source.model_copy(update={"url": "https://example.test/missing.csv"})
    client, _ = make_client()
    with pytest.raises(FetchError, match="download failed"):
        fetch(source, tmp_path / "raw", Lockfile(tmp_path / "lock.json"), client=client)


def test_redownload_matching_the_pin_does_not_touch_the_lock(
    tmp_path: Path, sdmx_source: Source, make_client: ClientFactory
) -> None:
    lock = Lockfile(tmp_path / "lock.json")
    client, calls = make_client()
    first = fetch(sdmx_source, tmp_path / "raw", lock, client=client)
    entry = lock.entries["sdmx"]
    first.path.unlink()  # cache lost (fresh clone), publisher unchanged
    again = fetch(sdmx_source, tmp_path / "raw", lock, client=client)
    assert not again.from_cache and len(calls) == 2
    assert lock.entries["sdmx"] is entry  # same pin, same fetched_at
