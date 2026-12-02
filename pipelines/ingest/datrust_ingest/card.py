"""
Dataset card: the structured description of a dataset, in one JSON document.

The same schema is the extraction target of Module 2 (cards generated from a
seller's messy docs), so keep it stable and versioned.
"""
from __future__ import annotations

from typing import Any

from datrust_ingest.fetch import LockEntry
from datrust_ingest.manifest import Source
from datrust_ingest.validate import Validation

CARD_SCHEMA_VERSION = "1.0"


def build_card(
    source: Source,
    profile: dict[str, Any],
    quality: dict[str, Any],
    validation: Validation,
    provenance: LockEntry,
    source_meta: dict[str, str],
    parquet_path: str,
) -> dict[str, Any]:
    columns = [
        {
            "name": name,
            "type": source.columns[name].type,
            "description": source.columns[name].description,
            "optional": source.columns[name].optional,
            **stats,
        }
        for name, stats in profile["columns"].items()
    ]
    return {
        "schema_version": CARD_SCHEMA_VERSION,
        "id": source.id,
        "title": source.title,
        "description": " ".join(source.description.split()),
        "publisher": source.publisher,
        "source_url": source.source_url,
        "license": source.license.model_dump(),
        "language": source.language,
        "domain": source.domain,
        "row_count": profile["row_count"],
        "column_count": profile["column_count"],
        "key": source.key,
        "columns": columns,
        "temporal_coverage": profile.get("temporal_coverage"),
        "geo_coverage": profile.get("geo_coverage"),
        "quality": quality,
        "validation": {"ok": validation.ok, "errors": validation.errors, "warnings": validation.warnings},
        "provenance": {
            "url": provenance.url,
            "sha256": provenance.sha256,
            "bytes": provenance.bytes,
            "fetched_at": provenance.fetched_at,
            **source_meta,
        },
        "artefacts": {"parquet": parquet_path},
    }
