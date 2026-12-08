"""The question set (evals/agent/questions.yaml): typed, validated, and checkable against the data."""
from __future__ import annotations

from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, model_validator

Kind = Literal["numeric", "label", "doc", "abstain"]
Split = Literal["dev", "test"]


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str
    split: Split
    lang: Literal["en", "fr"]
    kind: Kind
    question: str
    dataset: str | None = None
    reason: str | None = None
    reference_sql: str | None = None
    expected: float | str | None = None
    tol_abs: float | None = None
    tol_rel: float | None = None
    accept: list[str] | list[list[str]] | None = None

    @model_validator(mode="after")
    def _shape(self) -> Question:
        if self.kind == "numeric":
            if not isinstance(self.expected, int | float) or self.reference_sql is None:
                raise ValueError(f"{self.id}: numeric needs a numeric `expected` and `reference_sql`")
            if self.tol_abs is None and self.tol_rel is None:
                raise ValueError(f"{self.id}: numeric needs tol_abs or tol_rel")
        elif self.kind == "label":
            if not isinstance(self.expected, str) or self.reference_sql is None or not self.labels:
                raise ValueError(f"{self.id}: label needs a string `expected`, `reference_sql` and `accept` aliases")
        elif self.kind == "doc":
            if not self.groups:
                raise ValueError(f"{self.id}: doc needs `accept` as a list of alias groups")
        elif self.expected is not None or self.accept is not None:
            raise ValueError(f"{self.id}: abstain questions take no expected answer")
        return self

    @property
    def labels(self) -> list[str]:
        """Aliases of a label answer (`accept` as a flat list)."""
        return [a for a in self.accept or [] if isinstance(a, str)]

    @property
    def groups(self) -> list[list[str]]:
        """Alias groups of a doc answer: every group must be matched."""
        return [g for g in self.accept or [] if isinstance(g, list)]


def load_questions(path: Path) -> list[Question]:
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    questions = [Question.model_validate(q) for q in raw["questions"]]
    ids = [q.id for q in questions]
    duplicates = {i for i in ids if ids.count(i) > 1}
    if duplicates:
        raise ValueError(f"duplicate question ids: {sorted(duplicates)}")
    return questions


def select(questions: list[Question], split: str = "all", ids: list[str] | None = None) -> list[Question]:
    chosen = [q for q in questions if split == "all" or q.split == split]
    if ids:
        wanted = set(ids)
        chosen = [q for q in chosen if q.id in wanted]
    return chosen
