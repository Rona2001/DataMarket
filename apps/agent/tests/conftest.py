"""
Tests run on a real Postgres with pgvector: TEST_DATABASE_URL in CI (pgvector
service container), else an embedded pgserver. Models are deterministic
stand-ins (HashEmbedder, OverlapReranker): no download, stable results.
"""
from __future__ import annotations

import os
import tempfile
from collections.abc import AsyncIterator
from typing import Any

import pytest
from datrust_agent.retrieval import store
from psycopg import AsyncConnection

DB_NAME = "datrust_agent_test"


def _database_url() -> str:
    url = os.environ.get("TEST_DATABASE_URL")
    if url:
        return url
    import pgserver
    from psycopg import connect

    srv = pgserver.get_server(os.path.join(tempfile.gettempdir(), "datrust-pgtest"), cleanup_mode="stop")
    with connect(srv.get_uri(), autocommit=True) as admin:
        if not admin.execute("SELECT 1 FROM pg_database WHERE datname = %s", (DB_NAME,)).fetchone():
            admin.execute(f"CREATE DATABASE {DB_NAME}")
    return srv.get_uri().replace("/postgres?", f"/{DB_NAME}?")


URL = _database_url()
if "test" not in URL.split("?")[0].rsplit("/", 1)[-1]:
    raise RuntimeError(f"refusing to run against a database whose name lacks 'test': {URL}")


@pytest.fixture
async def conn() -> AsyncIterator[AsyncConnection]:
    connection = await store.connect(URL)
    yield connection
    await connection.close()


def card(dataset_id: str, title: str, description: str, columns: list[dict[str, Any]], lang: str = "en") -> dict[str, Any]:
    return {
        "id": dataset_id, "title": title, "description": description, "publisher": "Test", "domain": "test",
        "license": {"name": "CC BY 4.0", "url": "https://example.test"}, "language": lang, "row_count": 10,
        "columns": columns, "temporal_coverage": {"min": 2020, "max": 2023, "granularity": "year"},
        "geo_coverage": None, "provenance": {"sha256": f"sha-{dataset_id}"},
    }


CARDS = [
    card("unemployment", "Monthly unemployment rate by country",
         "Unemployment rate as a percentage of the active population.",
         [{"name": "geo", "type": "category", "description": "Country code"},
          {"name": "value", "type": "float", "description": "Unemployment rate, percent", "min": 2.1, "max": 25.0}]),
    card("accidents", "Accidents corporels de la circulation routière",
         "Une ligne par accident corporel en France.",
         [{"name": "lum", "type": "category",
           "description": "Lumière: 1 plein jour, 3 nuit sans éclairage public, 5 nuit avec éclairage public allumé",
           "top_values": [{"value": "1", "pct": 66.0}]},
          {"name": "atm", "type": "category", "description": "Conditions atmosphériques: 2 pluie légère, 5 brouillard"}],
         lang="fr"),
    card("stations", "Gares de voyageurs", "Liste des gares de voyageurs avec leur position.",
         [{"name": "nom", "type": "string", "description": "Nom de la gare", "sample_values": ["Abancourt"]}], lang="fr"),
]
