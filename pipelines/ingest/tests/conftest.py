"""Offline fixtures: a tiny manifest over local files, served through a mock HTTP transport."""
from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

import httpx
import pytest
from datrust_ingest.manifest import Manifest, Source

FIXTURES = Path(__file__).parent / "fixtures"

BASE = {
    "publisher": "Test", "source_url": "https://example.test", "domain": "test",
    "license": {"name": "CC BY 4.0", "url": "https://creativecommons.org/licenses/by/4.0/"},
}


@pytest.fixture
def sdmx_source() -> Source:
    return Source.model_validate({
        **BASE, "id": "sdmx", "title": "SDMX", "description": "Unemployment", "language": "en",
        "format": "sdmx_csv", "url": "https://example.test/sdmx.csv",
        "columns": {
            "geo": {"type": "category", "description": "Country code"},
            "period": {"type": "month", "description": "Month"},
            "value": {"type": "float", "description": "Rate"},
            "flag": {"type": "category", "description": "Flag", "optional": True},
        },
        "key": ["geo", "period"], "temporal": "period", "geo": "geo", "expected_rows": {"min": 1, "max": 10},
    })


@pytest.fixture
def worldbank_source() -> Source:
    return Source.model_validate({
        **BASE, "id": "wb", "title": "WB", "description": "Life expectancy", "language": "en",
        "format": "worldbank_json", "url": "https://example.test/wb.json",
        "columns": {
            "country": {"type": "string", "description": "Name"},
            "iso3": {"type": "category", "description": "Code"},
            "year": {"type": "year", "description": "Year"},
            "value": {"type": "float", "description": "Years", "optional": True},
        },
        "key": ["iso3", "year"], "temporal": "year", "geo": "iso3", "expected_rows": {"min": 1, "max": 10},
    })


@pytest.fixture
def csv_source() -> Source:
    return Source.model_validate({
        **BASE, "id": "frcsv", "title": "FR", "description": "Conso", "language": "fr",
        "format": "csv", "url": "https://example.test/fr.csv",
        "csv": {"sep": ";", "decimal": ","}, "drop_columns": ["geo_shape"],
        "columns": {
            "annee": {"type": "year", "description": "Année"},
            "region": {"type": "category", "description": "Région"},
            "conso": {"type": "float", "description": "GWh"},
        },
        "key": ["annee", "region"], "temporal": "annee", "geo": "region", "expected_rows": {"min": 1, "max": 10},
    })


@pytest.fixture
def manifest(sdmx_source: Source, worldbank_source: Source, csv_source: Source) -> Manifest:
    return Manifest(sources=[sdmx_source, worldbank_source, csv_source])


FILES = {"/sdmx.csv": "sdmx.csv", "/wb.json": "worldbank.json", "/fr.csv": "fr.csv"}


@pytest.fixture
def served() -> dict[str, bytes]:
    """Bytes served per path; tests mutate this to simulate a publisher update."""
    return {path: (FIXTURES / name).read_bytes() for path, name in FILES.items()}


@pytest.fixture
def make_client(served: dict[str, bytes]) -> Callable[[], tuple[httpx.Client, list[str]]]:
    def factory() -> tuple[httpx.Client, list[str]]:
        calls: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            calls.append(request.url.path)
            body = served.get(request.url.path)
            return httpx.Response(200, content=body) if body is not None else httpx.Response(404)

        return httpx.Client(transport=httpx.MockTransport(handler)), calls

    return factory
