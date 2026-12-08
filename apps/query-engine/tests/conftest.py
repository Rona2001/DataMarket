"""A synthetic catalog in a temp dir: one accident-like dataset with public, restricted and hidden columns."""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
import pytest
from query_engine.engine import QueryEngine
from query_engine.policy import Registry, load_registry

ROWS = (
    # 30 rows in region A (day), 12 in B (night), 3 in C (night): C is below k = 10.
    [{"region": "A", "light": "day", "hour": h % 24, "speed": 50 + h, "lat": 48.0 + h / 100, "victim": f"a{h}"}
     for h in range(30)]
    + [{"region": "B", "light": "night", "hour": 22, "speed": 80 + h, "lat": 45.0 + h / 100, "victim": f"b{h}"}
       for h in range(12)]
    + [{"region": "C", "light": "night", "hour": 3, "speed": 130, "lat": 43.3, "victim": f"c{h}"} for h in range(3)]
)
POLICY = """
limits: {min_group_size: 10, max_rows: 5, timeout_s: 2, memory_limit: 128MB, threads: 1}
datasets:
  crashes:
    hidden: [victim]
    restricted: [lat]
"""


@pytest.fixture(scope="session")
def data_dir(tmp_path_factory: pytest.TempPathFactory) -> Path:
    root = tmp_path_factory.mktemp("data")
    (root / "parquet").mkdir()
    (root / "cards").mkdir()
    pd.DataFrame(ROWS).to_parquet(root / "parquet" / "crashes.parquet", index=False)
    card = {"id": "crashes", "columns": [{"name": n} for n in ROWS[0]]}
    (root / "cards" / "crashes.json").write_text(json.dumps(card))
    catalog = {"datasets": [{"id": "crashes", "card": "cards/crashes.json", "parquet": "parquet/crashes.parquet"}]}
    (root / "catalog.json").write_text(json.dumps(catalog))
    (root / "policies.yaml").write_text(POLICY)
    return root


@pytest.fixture(scope="session")
def registry(data_dir: Path) -> Registry:
    return load_registry(data_dir, data_dir / "policies.yaml")


@pytest.fixture(scope="session")
def engine(registry: Registry) -> QueryEngine:
    return QueryEngine(registry)
