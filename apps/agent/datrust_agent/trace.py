"""Per-question trace: what each node did, how long it took, how many tokens it used."""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any


@dataclass
class Step:
    node: str
    ms: float
    input_tokens: int = 0
    output_tokens: int = 0
    detail: dict[str, Any] = field(default_factory=dict)


@dataclass
class Trace:
    steps: list[Step] = field(default_factory=list)
    started: float = field(default_factory=time.perf_counter)

    def add(self, step: Step) -> None:
        self.steps.append(step)

    def summary(self) -> dict[str, Any]:
        return {
            "total_ms": round((time.perf_counter() - self.started) * 1000, 1),
            "llm_calls": sum(1 for s in self.steps if s.node == "read"),
            "queries": sum(1 for s in self.steps if s.node == "query"),
            "input_tokens": sum(s.input_tokens for s in self.steps),
            "output_tokens": sum(s.output_tokens for s in self.steps),
            "steps": [vars(s) for s in self.steps],
        }
