"""
Raw bytes -> typed DataFrame.

Everything is read as text first, then coerced column by column to the type
declared in the manifest. A value that is present in the file but fails
coercion is counted (`invalid`), never silently turned into a null: that count
is the validity dimension of the quality score.
"""
from __future__ import annotations

import io
import json
from dataclasses import dataclass, field
from typing import Any

import pandas as pd

from datrust_ingest.manifest import ColumnType, Source

SDMX_COLUMNS = {"geo": "geo", "TIME_PERIOD": "period", "OBS_VALUE": "value", "OBS_FLAG": "flag"}


class ParseError(RuntimeError):
    """The raw file does not have the expected structure."""


@dataclass
class Parsed:
    frame: pd.DataFrame
    invalid: dict[str, int]  # values present but not coercible to the declared type
    missing_columns: list[str]  # declared in the manifest, absent from the file
    extra_columns: list[str]  # in the file, not declared (dropped)
    source_meta: dict[str, str] = field(default_factory=dict)


def parse(source: Source, data: bytes) -> Parsed:
    meta: dict[str, str] = {}
    if source.format == "sdmx_csv":
        raw = _read_csv(data, sep=",", encoding="utf-8")
        if "LAST UPDATE" in raw.columns:
            meta["publisher_last_update"] = str(raw["LAST UPDATE"].dropna().max())
        raw = raw.rename(columns=SDMX_COLUMNS)
        extra = [c for c in raw.columns if c not in SDMX_COLUMNS.values()]
        raw = raw.drop(columns=extra)
        extra = []  # SDMX dimension columns are fixed by the query key: not worth reporting
    elif source.format == "worldbank_json":
        raw, meta = _read_worldbank(data)
        extra = []
    else:
        raw = _read_csv(data, sep=source.csv.sep, encoding=source.csv.encoding)
        raw = raw.drop(columns=[c for c in source.drop_columns if c in raw.columns]).rename(columns=source.rename)
        extra = [c for c in raw.columns if c not in source.columns]
        raw = raw.drop(columns=extra)

    missing = [c for c in source.columns if c not in raw.columns]
    typed: dict[str, pd.Series[Any]] = {}
    invalid: dict[str, int] = {}
    for name, column in source.columns.items():
        if name not in raw.columns:
            continue
        typed[name], invalid[name] = coerce(raw[name], column.type, decimal=source.csv.decimal)
    frame = pd.DataFrame(typed, columns=[c for c in source.columns if c in typed])
    return Parsed(frame, invalid, missing, extra, meta)


def _read_csv(data: bytes, *, sep: str, encoding: str) -> pd.DataFrame:
    try:
        return pd.read_csv(io.BytesIO(data), sep=sep, encoding=encoding, dtype=str, keep_default_na=False)
    except (UnicodeDecodeError, pd.errors.ParserError) as exc:
        raise ParseError(f"unreadable CSV: {exc}") from exc


def _read_worldbank(data: bytes) -> tuple[pd.DataFrame, dict[str, str]]:
    try:
        meta, rows = json.loads(data)
    except (ValueError, TypeError) as exc:
        raise ParseError(f"unexpected World Bank payload: {exc}") from exc
    if int(meta.get("pages", 1)) != 1:
        raise ParseError(f"World Bank response is paginated ({meta.get('pages')} pages): raise per_page")
    records = [
        {
            "country": r["country"]["value"],
            # Income-group aggregates ("High income", ...) have no ISO3 code:
            # fall back to the World Bank's own code (e.g. XD) so the key stays complete.
            "iso3": r["countryiso3code"] or r["country"]["id"],
            "year": r["date"],
            "value": "" if r["value"] is None else str(r["value"]),
        }
        for r in rows
    ]
    return pd.DataFrame.from_records(records, columns=["country", "iso3", "year", "value"]).astype(str), {
        "publisher_last_update": str(meta.get("lastupdated", ""))
    }


def coerce(raw: pd.Series[Any], kind: ColumnType, *, decimal: str = ".") -> tuple[pd.Series[Any], int]:
    """Coerce text to `kind`. Returns the typed series and the number of invalid values."""
    text = raw.astype("string").str.strip().replace("", pd.NA)
    present = text.notna()

    typed: pd.Series[Any]
    if kind in ("string", "category"):
        typed = text
    elif kind == "float":
        cleaned = text.str.replace(decimal, ".", regex=False) if decimal != "." else text
        typed = pd.to_numeric(cleaned, errors="coerce").astype("Float64")
    elif kind in ("integer", "year"):
        numbers = pd.to_numeric(text, errors="coerce")
        whole = numbers.where(numbers.isna() | (numbers % 1 == 0))
        if kind == "year":
            whole = whole.where(whole.between(1800, 2100))
        typed = whole.astype("Int64")
    elif kind == "month":
        typed = pd.to_datetime(text, format="%Y-%m", errors="coerce")
    else:  # date
        typed = pd.to_datetime(text, format="ISO8601", errors="coerce")

    invalid = int((present & typed.isna()).sum())
    return typed, invalid
