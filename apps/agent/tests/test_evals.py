"""
Offline checks of the eval harness: the question set, the scorer, resumable runs and
the report. No LLM is called. The reference-SQL check runs only when the pinned data
(data/parquet) is present, as after `datrust-ingest run --source snapshot`.
"""
from __future__ import annotations

import os
from collections import Counter
from pathlib import Path
from typing import Any

import pytest
from datrust_agent.evals.questions import Question, load_questions, select
from datrust_agent.evals.report import summarise, wilson
from datrust_agent.evals.runner import load_responses, run
from datrust_agent.evals.scoring import score, values_in
from datrust_agent.evals.systems import Response
from datrust_agent.runtime import REPO_ROOT

QUESTIONS = load_questions(REPO_ROOT / "evals" / "agent" / "questions.yaml")
DATA = Path(os.environ.get("AGENT_DATA_DIR", REPO_ROOT / "data"))


# ── The question set ──────────────────────────────────────────────────────────

def test_question_set_shape() -> None:
    assert len(QUESTIONS) >= 50
    kinds = Counter(q.kind for q in QUESTIONS)
    assert set(kinds) == {"numeric", "label", "doc", "abstain"}
    for split in ("dev", "test"):
        assert {q.kind for q in QUESTIONS if q.split == split} == set(kinds), f"{split} misses a kind"
    test_share = sum(q.split == "test" for q in QUESTIONS) / len(QUESTIONS)
    assert 0.25 <= test_share <= 0.4
    assert {q.lang for q in QUESTIONS} == {"en", "fr"}


@pytest.mark.skipif(not (DATA / "parquet").exists(), reason="pinned data not present (run the ingest pipeline)")
def test_reference_sql_reproduces_every_expected_answer() -> None:
    from query_engine.engine import QueryEngine
    from query_engine.policy import load_registry
    engine = QueryEngine(load_registry(DATA, REPO_ROOT / "apps" / "query-engine" / "policies.yaml"))
    for q in QUESTIONS:
        if q.reference_sql is None:
            continue
        value = engine.run(q.reference_sql, "licensed").rows[0][0]
        if q.kind == "numeric":
            assert abs(float(value) - float(q.expected)) <= max(q.tol_abs or 0, 0.001 * abs(float(q.expected))), q.id  # type: ignore[arg-type]
        else:
            assert str(value) == q.expected, q.id


# ── Scoring ───────────────────────────────────────────────────────────────────

def _q(**fields: Any) -> Question:
    base: dict[str, Any] = {"id": "x", "split": "dev", "lang": "en", "question": "?"}
    return Question.model_validate(base | fields)


NUMERIC = _q(kind="numeric", expected=484910328, tol_rel=0.005, reference_sql="SELECT 1")
RATE = _q(kind="numeric", expected=11.358, tol_abs=0.05, reference_sql="SELECT 1")


@pytest.mark.parametrize(("question", "answer", "correct"), [
    (NUMERIC, "484,910,328 nights.", True),
    (NUMERIC, "484 910 328 nuitées.", True),            # French thousands
    (NUMERIC, "About 484.9 million nights.", True),     # scale word
    (NUMERIC, "Environ 485 millions de nuitées.", True),
    (NUMERIC, "About 450 million nights.", False),
    (RATE, "The average was 11.36 %.", True),
    (RATE, "Le taux moyen était de 11,4 %.", True),     # rounded to one decimal, within 0.05
    (RATE, "The rate was 10.8 % in December.", False),
])
def test_numeric_scoring(question: Question, answer: str, correct: bool) -> None:
    assert score(question, answer, declined=False).correct is correct


def test_label_scoring_folds_case_and_accents() -> None:
    q = _q(kind="label", expected="Île-de-France", accept=["Île-de-France", "IDF"], reference_sql="SELECT 1")
    assert score(q, "C'est l'ile-de-france.", declined=False).correct
    assert score(q, "L’Île\u2011de\u2011France.", declined=False).correct  # non-breaking hyphens (dev run v1)
    assert not score(q, "Hauts-de-France.", declined=False).correct
    j = _q(kind="label", expected="JP", accept=["JP", "Japan"], reference_sql="SELECT 1")
    assert not score(j, "JPY is the currency.", declined=False).correct  # whole words only


def test_doc_scoring_needs_every_group() -> None:
    q = _q(kind="doc", accept=[["crépuscule", "dusk"], ["aube", "dawn"]])
    assert score(q, "lum = 2: crépuscule ou aube.", declined=False).correct
    assert not score(q, "lum = 2: dusk.", declined=False).correct


def test_refusals() -> None:
    abstain = _q(kind="abstain")
    assert score(abstain, "I cannot answer.", declined=True).correct
    assert not score(abstain, "Mars has 8 billion people.", declined=False).correct
    assert not score(RATE, "I cannot answer.", declined=True).correct  # over-refusal is wrong too


def test_values_in_reads_scales_and_both_notations() -> None:
    values = values_in("2,9 milliards et 1,156 cas")
    assert 2.9e9 in values and 1156 in values and 1.156 in values


# ── Resumable runs ────────────────────────────────────────────────────────────

class FakeSystem:
    name = "fake"

    def __init__(self, fail_on: str | None = None) -> None:
        self.calls: list[str] = []
        self.fail_on = fail_on
        self.prompt = "v1"

    def fingerprint(self) -> str:
        return self.prompt

    async def run(self, qid: str, question: str) -> Response:
        self.calls.append(qid)
        if qid == self.fail_on:
            return Response("fake", qid, "error", "", [], [], 1, 0, 0, 1.0, error="429 from m: rate limited")
        return Response("fake", qid, "answered", f"answer {qid}", [], [], 1, 10, 5, 100.0)


async def test_runs_resume_and_stop_cleanly_on_rate_limits(tmp_path: Path) -> None:
    questions = select(QUESTIONS, ids=["n01", "n02", "n04"])
    system = FakeSystem(fail_on="n04")
    assert await run([system], questions, results_dir=tmp_path) is False  # stopped at n04
    assert set(load_responses("fake", tmp_path)) == {"n01", "n02"}          # the error was not saved

    system.fail_on = None
    system.calls.clear()
    assert await run([system], questions, results_dir=tmp_path) is True
    assert system.calls == ["n04"]                                          # resumed where it stopped

    system.prompt = "v2"                                                    # the system changed
    system.calls.clear()
    await run([system], questions, results_dir=tmp_path)
    assert system.calls == ["n01", "n02", "n04"]


# ── Report ────────────────────────────────────────────────────────────────────

def test_summary_and_wilson_interval() -> None:
    rows = [
        {"id": "a", "kind": "numeric", "missing": False, "status": "answered", "correct": True, "unsupported": [],
         "faithfulness": 1.0, "llm_calls": 2, "input_tokens": 1000, "output_tokens": 100, "latency_ms": 1000.0},
        {"id": "b", "kind": "abstain", "missing": False, "status": "declined", "correct": True, "unsupported": [],
         "faithfulness": None, "llm_calls": 1, "input_tokens": 500, "output_tokens": 50, "latency_ms": 3000.0},
        {"id": "c", "kind": "numeric", "missing": True, "correct": False},
    ]
    s = summarise(rows)
    assert s["n"] == 3 and s["errors"] == 1 and s["accuracy"] == 0.667
    assert s["by_kind"]["numeric"] == {"n": 2, "accuracy": 0.5}
    assert s["over_refusal"] == 0.0 and s["faithfulness"] == 1.0
    assert s["cost_per_query_usd"] == pytest.approx(((1000 * 0.33 + 100 * 0.71) + (500 * 0.33 + 50 * 0.71)) / 2e6)
    lo, hi = wilson(8, 10)
    assert (lo, hi) == (0.49, 0.943)  # 8/10 correct: the interval is wide at this sample size
