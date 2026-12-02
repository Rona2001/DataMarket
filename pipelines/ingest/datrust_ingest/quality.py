"""
Quality score, 0 to 100, from four transparent dimensions.

  completeness  share of non-empty cells in required columns
  validity      share of present values that match the declared type
  uniqueness    share of rows that are not duplicates on the declared key
  timeliness    100 when the latest period is within a year of the snapshot,
                falling linearly to 0 at ten years (temporal datasets only)

Weights are renormalised over the dimensions that apply. Timeliness is
measured against the snapshot date, not "now", so a pinned snapshot always
gets the same score.
"""
from __future__ import annotations

from datetime import date
from typing import Any

import pandas as pd

from datrust_ingest.manifest import Source
from datrust_ingest.parse import Parsed
from datrust_ingest.validate import Validation

WEIGHTS = {"completeness": 0.35, "validity": 0.30, "uniqueness": 0.20, "timeliness": 0.15}


def _latest(frame: pd.DataFrame, source: Source) -> date | None:
    if not source.temporal or source.temporal not in frame.columns:
        return None
    latest = frame[source.temporal].dropna().max()
    if pd.isna(latest):
        return None
    if source.columns[source.temporal].type == "year":
        return date(int(latest), 12, 31)
    if isinstance(latest, pd.Timestamp):
        return latest.date()
    return None


def score(source: Source, parsed: Parsed, validation: Validation, as_of: date) -> dict[str, Any]:
    frame = parsed.frame
    rows = len(frame)
    required = [c for c in frame.columns if not source.columns[c].optional]
    dims: dict[str, float] = {}

    cells = rows * len(required)
    dims["completeness"] = 100 * (1 - int(frame[required].isna().sum().sum()) / cells) if cells else 0.0

    present = int(frame.notna().sum().sum()) + sum(parsed.invalid.values())
    dims["validity"] = 100 * (1 - sum(parsed.invalid.values()) / present) if present else 0.0

    dims["uniqueness"] = 100 * (1 - validation.duplicate_keys / rows) if rows else 0.0

    latest = _latest(frame, source)
    if latest is not None:
        age_years = max(0.0, (as_of - latest).days / 365.25)
        dims["timeliness"] = max(0.0, min(100.0, 100 * (1 - (age_years - 1) / 9))) if age_years > 1 else 100.0

    total_weight = sum(WEIGHTS[d] for d in dims)
    value = sum(dims[d] * WEIGHTS[d] for d in dims) / total_weight
    return {
        "score": round(value, 1),
        "grade": grade(value),
        "dimensions": {d: round(v, 1) for d, v in dims.items()},
        "weights": {d: WEIGHTS[d] for d in dims},
        "as_of": as_of.isoformat(),
    }


def grade(value: float) -> str:
    for threshold, letter in ((90, "A"), (80, "B"), (65, "C"), (50, "D")):
        if value >= threshold:
            return letter
    return "E"
