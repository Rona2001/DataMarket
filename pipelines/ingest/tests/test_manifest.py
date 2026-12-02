from pathlib import Path

import pytest
from datrust_ingest.manifest import Manifest, Source, load_manifest
from pydantic import ValidationError

REAL_MANIFEST = Path(__file__).parents[1] / "sources.yaml"


def test_real_manifest_loads_and_every_column_is_documented() -> None:
    manifest = load_manifest(REAL_MANIFEST)
    assert len(manifest.sources) == 8
    for source in manifest.sources:
        assert source.license.name and source.license.url.startswith("https://")
        assert all(len(c.description) > 3 for c in source.columns.values())


def test_key_must_reference_a_declared_column(sdmx_source: Source) -> None:
    data = sdmx_source.model_dump()
    data["key"] = ["geo", "nope"]
    with pytest.raises(ValidationError, match="'nope' is referenced but not declared"):
        Source.model_validate(data)


def test_unknown_fields_are_rejected(sdmx_source: Source) -> None:
    data = sdmx_source.model_dump()
    data["licence"] = "typo"
    with pytest.raises(ValidationError):
        Source.model_validate(data)


def test_duplicate_ids_are_rejected(sdmx_source: Source) -> None:
    with pytest.raises(ValidationError, match="duplicate source ids"):
        Manifest(sources=[sdmx_source, sdmx_source])
