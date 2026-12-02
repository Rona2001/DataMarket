"""Validation: errors block a dataset from being published, warnings are reported on its card."""
from __future__ import annotations

from dataclasses import dataclass, field

from datrust_ingest.manifest import Source
from datrust_ingest.parse import Parsed

# A column with more than this share of non-coercible values is an error, not noise.
MAX_INVALID_SHARE = 0.05


@dataclass
class Validation:
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    duplicate_keys: int = 0

    @property
    def ok(self) -> bool:
        return not self.errors


def validate(source: Source, parsed: Parsed) -> Validation:
    result = Validation()
    frame = parsed.frame

    if parsed.missing_columns:
        result.errors.append(f"declared columns missing from the file: {parsed.missing_columns}")
    if parsed.extra_columns:
        result.warnings.append(f"undeclared columns dropped: {parsed.extra_columns}")

    rows = len(frame)
    bounds = source.expected_rows
    if not bounds.min <= rows <= bounds.max:
        result.errors.append(f"{rows} rows, expected between {bounds.min} and {bounds.max}")

    key = [k for k in source.key if k in frame.columns]
    if key and rows:
        null_keys = int(frame[key].isna().any(axis=1).sum())
        if null_keys:
            result.errors.append(f"{null_keys} rows with an empty key {key}")
        result.duplicate_keys = int(frame.duplicated(subset=key).sum())
        if result.duplicate_keys:
            result.errors.append(f"{result.duplicate_keys} duplicate rows on key {key}")

    for name, bad in parsed.invalid.items():
        if not bad:
            continue
        present = int(frame[name].notna().sum()) + bad
        share = bad / present if present else 0.0
        message = f"{name}: {bad} values not coercible to {source.columns[name].type} ({share:.1%})"
        (result.errors if share > MAX_INVALID_SHARE else result.warnings).append(message)

    for name in frame.columns:
        if rows and frame[name].isna().all() and not source.columns[name].optional:
            result.warnings.append(f"{name}: column is entirely empty")
    return result
