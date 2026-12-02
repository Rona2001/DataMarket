import json
from collections.abc import Callable
from pathlib import Path

import httpx
import pandas as pd
from datrust_ingest.fetch import Lockfile
from datrust_ingest.manifest import Manifest
from datrust_ingest.pipeline import Layout, run_source, write_catalog

ClientFactory = Callable[[], tuple[httpx.Client, list[str]]]


def test_end_to_end_then_offline_rerun_is_identical(
    tmp_path: Path, manifest: Manifest, make_client: ClientFactory
) -> None:
    layout = Layout(tmp_path / "data")
    lock = Lockfile(tmp_path / "lock.json")
    client, _ = make_client()
    sources = [manifest.get("wb"), manifest.get("frcsv")]

    results = [run_source(s, layout, lock, client=client) for s in sources]
    assert all(r.ok for r in results)
    write_catalog(layout, results, [s.id for s in sources])

    card = json.loads((layout.cards / "frcsv.json").read_text())
    assert card["schema_version"] == "1.0"
    assert card["provenance"]["sha256"] == lock.entries["frcsv"].sha256
    assert card["temporal_coverage"] == {"column": "annee", "granularity": "year", "min": 2022, "max": 2023}
    assert card["geo_coverage"]["values"] == ["Bretagne", "Normandie"]
    assert pd.read_parquet(layout.parquet / "frcsv.parquet")["conso"].sum() == 67357.4

    catalog = json.loads(layout.catalog.read_text())
    assert [d["id"] for d in catalog["datasets"]] == ["wb", "frcsv"] and catalog["failed"] == []

    lock.save()
    rerun = run_source(manifest.get("frcsv"), layout, Lockfile(tmp_path / "lock.json"), offline=True)
    assert rerun.from_cache and rerun.card == card


def test_invalid_dataset_produces_no_artefacts(
    tmp_path: Path, manifest: Manifest, make_client: ClientFactory
) -> None:
    layout = Layout(tmp_path / "data")
    client, _ = make_client()
    result = run_source(manifest.get("sdmx"), layout, Lockfile(tmp_path / "lock.json"), client=client)
    assert not result.ok and result.card is None
    assert not (layout.parquet / "sdmx.parquet").exists()
