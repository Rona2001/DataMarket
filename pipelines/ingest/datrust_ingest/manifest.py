"""Typed model of sources.yaml. A malformed entry fails at load time, not mid-run."""
from __future__ import annotations

from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, model_validator

ColumnType = Literal["string", "category", "integer", "float", "year", "month", "date"]
SourceFormat = Literal["csv", "sdmx_csv", "worldbank_json"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class License(_Strict):
    name: str
    url: str


class Column(_Strict):
    type: ColumnType
    description: str = Field(min_length=3)
    # Sparse by design (e.g. observation flags): excluded from completeness.
    optional: bool = False


class CsvOptions(_Strict):
    sep: str = ","
    decimal: str = "."
    encoding: str = "utf-8"


class RowRange(_Strict):
    min: int = Field(ge=0)
    max: int = Field(ge=1)


class Source(_Strict):
    id: str = Field(pattern=r"^[a-z0-9_]+$")
    title: str
    description: str
    publisher: str
    source_url: str
    license: License
    language: Literal["en", "fr"]
    domain: str
    format: SourceFormat
    url: str
    csv: CsvOptions = CsvOptions()
    drop_columns: list[str] = []
    rename: dict[str, str] = {}
    columns: dict[str, Column]
    key: list[str]
    temporal: str | None = None
    geo: str | None = None
    expected_rows: RowRange

    @model_validator(mode="after")
    def _references_exist(self) -> Source:
        declared = set(self.columns)
        for name in [*self.key, self.temporal, self.geo]:
            if name is not None and name not in declared:
                raise ValueError(f"{self.id}: '{name}' is referenced but not declared in columns")
        if self.expected_rows.min > self.expected_rows.max:
            raise ValueError(f"{self.id}: expected_rows.min > max")
        return self


class Manifest(_Strict):
    sources: list[Source]

    @model_validator(mode="after")
    def _unique_ids(self) -> Manifest:
        ids = [s.id for s in self.sources]
        dupes = {i for i in ids if ids.count(i) > 1}
        if dupes:
            raise ValueError(f"duplicate source ids: {sorted(dupes)}")
        return self

    def get(self, source_id: str) -> Source:
        for source in self.sources:
            if source.id == source_id:
                return source
        raise KeyError(f"unknown source '{source_id}'")


def load_manifest(path: Path) -> Manifest:
    with path.open(encoding="utf-8") as fh:
        return Manifest.model_validate(yaml.safe_load(fh))
