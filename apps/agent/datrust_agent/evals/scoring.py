"""
Deterministic answer scoring: no LLM judge decides whether an answer is right.

The question set says what a correct answer contains (a number within a tolerance,
an item's name, documented facts, or a refusal), so correctness is a rule. The LLM
judge (judge.py) is used for what a rule cannot check: whether every claim in the
answer is supported by what the system retrieved (faithfulness).
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

from datrust_agent.evals.questions import Question
from datrust_agent.grounding import number_matches, readings

# "484.9 million", "2,9 milliards": a scale word after a number multiplies it.
_SCALES = {
    "thousand": 1e3, "thousands": 1e3, "k": 1e3, "mille": 1e3, "milliers": 1e3,
    "million": 1e6, "millions": 1e6, "mn": 1e6,
    "billion": 1e9, "billions": 1e9, "bn": 1e9, "milliard": 1e9, "milliards": 1e9,
}


@dataclass(frozen=True)
class Score:
    correct: bool
    detail: str


# Hyphen look-alikes LLMs emit (non-breaking U+2011, en dash, minus...). Seen in the first
# dev run: "Île‑de‑France" with U+2011 hyphens failed to match a correct answer.
_DASHES = str.maketrans({c: "-" for c in "\u2010\u2011\u2012\u2013\u2014\u2015\u2212\ufe63\uff0d"})


def fold(text: str) -> str:
    """Lower case, no accents, plain hyphens: 'Île‑de‑France' matches 'ile-de-france'."""
    decomposed = unicodedata.normalize("NFKD", text.translate(_DASHES))
    return "".join(c for c in decomposed if not unicodedata.combining(c)).casefold()


def _mentions(answer: str, alias: str) -> bool:
    pattern = r"(?<![\w])" + re.escape(fold(alias)) + r"(?![\w])"
    return re.search(pattern, fold(answer)) is not None


def values_in(answer: str) -> list[float]:
    """Every value the numbers in `answer` can mean, scale words applied."""
    values: list[float] = []
    for match in number_matches(answer):
        word = re.match(r"\s*([^\W\d_]+)", answer[match.end():])
        scale = _SCALES.get(fold(word.group(1)), 1.0) if word else 1.0
        for value in readings(match.group(0)):
            values.append(value)
            if scale != 1.0:
                values.append(value * scale)
    return values


def score(question: Question, answer: str, declined: bool) -> Score:
    if question.kind == "abstain":
        return Score(declined, "declined" if declined else "answered a question it should decline")
    if declined:
        return Score(False, "declined an answerable question")
    if question.kind == "numeric":
        expected = float(question.expected)  # type: ignore[arg-type]
        tolerance = max(question.tol_abs or 0.0, (question.tol_rel or 0.0) * abs(expected))
        found = values_in(answer)
        hit = any(abs(v - expected) <= tolerance + 1e-9 for v in found)
        return Score(hit, f"expected {expected:g} (±{tolerance:g})" + ("" if hit else f", found {found[:6]}"))
    if question.kind == "label":
        hit = any(_mentions(answer, alias) for alias in question.labels)
        return Score(hit, f"expected one of {question.labels}")
    missing = [group for group in question.groups if not any(_mentions(answer, a) for a in group)]
    return Score(not missing, "all facts present" if not missing else f"missing {missing}")
