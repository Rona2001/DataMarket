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


def _parses(token: str) -> set[tuple[float, int]]:
    """Every (value, decimal places) `token` can mean in English or French notation.

    The precision belongs to the reading, not the token: "13,734" is 13734 (no
    decimals) in English and 13.734 (three decimals) in French, and each must
    match a source to its own precision. A shared tolerance let the French
    reading of a made-up total match any source number near 14.
    """
    compact = re.sub(r"[   ]", "", token)
    candidates = {
        compact.replace(",", ""),                       # 1,156.5 -> 1156.5 (EN thousands)
        compact.replace(".", "").replace(",", "."),     # 1.156,5 -> 1156.5 (FR thousands)
        compact.replace(",", "."),                      # 11,4 -> 11.4 (FR decimal)
        compact,
    }
    parsed: set[tuple[float, int]] = set()
    for candidate in candidates:
        try:
            value = float(candidate)
        except ValueError:
            continue
        parsed.add((value, len(candidate.partition(".")[2])))
    return parsed


# Digits replaced by placeholders ("14 ? ?"): seen live after a grounding retry. A single "?"
# after a number is ordinary punctuation, spaced in French ("en 2023 ? Oui").
_MASKED = re.compile(r"\d[\s\u00a0\u202f]*\?(?:[\s\u00a0\u202f]*\?)+")


def readings(token: str) -> set[float]:
    """Every numeric value `token` can mean in English or French notation."""
    return {value for value, _ in _parses(token)}


def numbers_in(text: str) -> list[str]:
    return [m.group(0) for m in _NUMBER.finditer(text)]


def number_matches(text: str) -> list[re.Match[str]]:
    """Numbers in `text` with their positions (the eval scorer reads the word after each)."""
    return list(_NUMBER.finditer(text))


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

    unsupported: list[str] = [m.group(0) for m in _MASKED.finditer(answer)]
    checked = len(unsupported)
    for token in numbers_in(answer):
        parses = _parses(token)
        if parses and all(v.is_integer() and 0 <= v <= 10 for v, _ in parses):
            continue
        checked += 1
        if not any(_matches(value, places, source) for value, places in parses for source in sources):
            unsupported.append(token)
    return GroundingReport(not unsupported, unsupported, checked)


def _matches(value: float, places: int, source: float) -> bool:
    """`value`, written with `places` decimals, is `source` rounded (integers: or within 0.5% of it)."""
    rounding: float = 0.5 * 10.0 ** -places + 1e-9
    if places:
        return abs(value - source) <= rounding  # 13.734 must not match 14 through relative slack
    return abs(value - source) <= max(rounding, 0.005 * abs(source))
