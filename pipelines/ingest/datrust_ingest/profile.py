"""Column and dataset profiles: the facts a buyer (or an agent) can rely on before purchase."""
from __future__ import annotations

from typing import Any

import pandas as pd

from datrust_ingest.manifest import Source

TOP_VALUES = 5
MAX_GEO_VALUES = 60
_TEMPORAL = {"year", "month", "date"}


def _scalar(value: Any) -> Any:
    """JSON-safe scalar: numpy/pandas types -> Python, timestamps -> ISO, NA -> None."""
    if value is None or (not isinstance(value, str) and pd.isna(value)):
        return None
    if isinstance(value, pd.Timestamp):
        return value.date().isoformat()
    if hasattr(value, "item"):
        return value.item()
    return value


def _round(value: Any, digits: int = 4) -> Any:
    value = _scalar(value)
    return round(value, digits) if isinstance(value, float) else value


def profile_column(series: pd.Series[Any], kind: str) -> dict[str, Any]:
    rows = len(series)
    non_null = series.dropna()
    profile: dict[str, Any] = {
        "null_pct": round(100 * (rows - len(non_null)) / rows, 2) if rows else 0.0,
        "distinct": int(non_null.nunique()),
    }
    if non_null.empty:
        return profile
    if kind in ("integer", "float"):
        profile.update(
            min=_round(non_null.min()), max=_round(non_null.max()),
            mean=_round(non_null.mean()), median=_round(non_null.median()),
        )
    elif kind in _TEMPORAL:
        profile.update(min=_scalar(non_null.min()), max=_scalar(non_null.max()))
    if kind == "category" or (kind == "string" and profile["distinct"] <= 20):
        counts = non_null.value_counts().head(TOP_VALUES)
        profile["top_values"] = [
            {"value": _scalar(v), "pct": round(100 * int(n) / len(non_null), 2)} for v, n in counts.items()
        ]
    profile["sample_values"] = [_scalar(v) for v in non_null.drop_duplicates().head(3)]
    return profile


def profile_dataset(source: Source, frame: pd.DataFrame) -> dict[str, Any]:
    columns = {name: profile_column(frame[name], source.columns[name].type) for name in frame.columns}
    result: dict[str, Any] = {"row_count": len(frame), "column_count": len(frame.columns), "columns": columns}
    if source.temporal and source.temporal in frame.columns:
        col = columns[source.temporal]
        result["temporal_coverage"] = {
            "column": source.temporal,
            "granularity": source.columns[source.temporal].type,
            "min": col.get("min"),
            "max": col.get("max"),
        }
    if source.geo and source.geo in frame.columns:
        values = sorted(str(v) for v in frame[source.geo].dropna().unique())
        result["geo_coverage"] = {
            "column": source.geo,
            "distinct": len(values),
            "values": values[:MAX_GEO_VALUES],
            "truncated": len(values) > MAX_GEO_VALUES,
        }
    return result
