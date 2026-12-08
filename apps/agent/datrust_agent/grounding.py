"""
Numeric grounding: every number in an answer must come from a source the agent
saw (a query result or a retrieved card chunk) or from the question itself.

This catches the most damaging failure for a data marketplace: a plausible
statistic the data does not contain. It also forces arithmetic into SQL: a
number the model computed in its head appears in no source and is rejected.

Numbers are written differently in French and English ("1,156" is 1156 in
English and 1.156 in French; "1 156,5" is French). Each token is read every
plausible way, and a match on any reading counts. Integers 0 to 10 are ignored
(list positions, "two datasets").
"""
from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any

_NUMBER = re.compile(r"(?<![\w.])-?\d{1,3}(?:[   ]\d{3})+(?:[.,]\d+)?(?![\w])|(?<![\w.])-?\d+(?:[.,]\d+)*(?![\w])")


def readings(token: str) -> set[float]:
    """Every numeric value `token` can mean in English or French notation."""
    compact = re.sub(r"[   ]", "", token)
    values: set[float] = set()
    candidates = {
        compact.replace(",", ""),                       # 1,156.5 -> 1156.5 (EN thousands)
        compact.replace(".", "").replace(",", "."),     # 1.156,5 -> 1156.5 (FR thousands)
        compact.replace(",", "."),                      # 11,4 -> 11.4 (FR decimal)
        compact,
    }
    for candidate in candidates:
        try:
            values.add(float(candidate))
        except ValueError:
            continue
    return values


def _decimals(token: str) -> int:
    match = re.search(r"[.,](\d+)$", token)
    return len(match.group(1)) if match and len(match.group(1)) != 3 else 0


def numbers_in(text: str) -> list[str]:
    return [m.group(0) for m in _NUMBER.finditer(text)]


@dataclass(frozen=True)
class GroundingReport:
    grounded: bool
    unsupported: list[str]
    checked: int


def check(answer: str, question: str, source_texts: Iterable[str], source_values: Iterable[Any]) -> GroundingReport:
    sources: set[float] = set()
    for text in [question, *source_texts]:
        for token in numbers_in(text):
            sources |= readings(token)
    for value in source_values:
        if isinstance(value, bool):
            continue
        if isinstance(value, int | float):
            sources.add(float(value))
        elif isinstance(value, str):
            for token in numbers_in(value):
                sources |= readings(token)

    unsupported: list[str] = []
    checked = 0
    for token in numbers_in(answer):
        values = readings(token)
        if values and all(v.is_integer() and 0 <= v <= 10 for v in values):
            continue
        checked += 1
        tolerance = 0.5 * 10 ** -_decimals(token)
        if not any(abs(v - s) <= max(tolerance, 0.005 * abs(s)) for v in values for s in sources):
            unsupported.append(token)
    return GroundingReport(not unsupported, unsupported, checked)
