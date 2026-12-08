"""
Who may see what, per dataset.

Column access levels:
  public      may be selected, grouped, filtered and aggregated
  restricted  aggregate-only, even after purchase (e.g. exact coordinates):
              allowed inside SUM/AVG/COUNT..., never in SELECT, WHERE, GROUP BY
              or ORDER BY on its own, and never in MIN/MAX (which return one row's value)
  hidden      never queryable, and never even loaded into the engine

Access modes:
  preview   before purchase: aggregates only, every returned group must cover at
            least `min_group_size` rows (smaller groups are suppressed)
  licensed  after purchase: rows allowed for public columns, still capped
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field

AccessMode = Literal["preview", "licensed"]
ColumnAccess = Literal["public", "restricted", "hidden"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Limits(_Strict):
    min_group_size: int = Field(10, ge=2)
    max_rows: int = Field(1000, ge=1)
    timeout_s: float = Field(5.0, gt=0)
    memory_limit: str = "256MB"
    threads: int = Field(2, ge=1)


class DatasetRule(_Strict):
    hidden: list[str] = []
    restricted: list[str] = []
    note: str | None = None


class PolicyFile(_Strict):
    limits: Limits = Limits()
    datasets: dict[str, DatasetRule] = {}


class DatasetPolicy(_Strict):
    name: str
    parquet: Path
    columns: dict[str, ColumnAccess]

    def access(self, column: str) -> ColumnAccess | None:
        return self.columns.get(column)

    @property
    def loadable(self) -> list[str]:
        return [c for c, a in self.columns.items() if a != "hidden"]


class Registry(_Strict):
    limits: Limits
    datasets: dict[str, DatasetPolicy]


def load_registry(data_dir: Path, policy_file: Path) -> Registry:
    """Datasets from the ingestion catalog (Parquet + card), access levels from the policy file."""
    policy = PolicyFile.model_validate(yaml.safe_load(policy_file.read_text(encoding="utf-8")) or {})
    catalog = json.loads((data_dir / "catalog.json").read_text(encoding="utf-8"))
    datasets: dict[str, DatasetPolicy] = {}
    for entry in catalog["datasets"]:
        card = json.loads((data_dir / entry["card"]).read_text(encoding="utf-8"))
        rule = policy.datasets.get(card["id"], DatasetRule())
        names = [c["name"] for c in card["columns"]]
        unknown = (set(rule.hidden) | set(rule.restricted)) - set(names)
        if unknown:
            raise ValueError(f"{card['id']}: policy names unknown columns {sorted(unknown)}")
        if set(rule.hidden) & set(rule.restricted):
            raise ValueError(f"{card['id']}: a column cannot be both hidden and restricted")
        columns: dict[str, ColumnAccess] = {
            n: "hidden" if n in rule.hidden else "restricted" if n in rule.restricted else "public" for n in names
        }
        datasets[card["id"]] = DatasetPolicy(name=card["id"], parquet=data_dir / entry["parquet"], columns=columns)
    return Registry(limits=policy.limits, datasets=datasets)
