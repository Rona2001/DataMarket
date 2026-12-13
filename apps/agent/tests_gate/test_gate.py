"""
Live regression gate (see datrust_agent/evals/gate.py). Needs an LLM key, the pinned
data and a retrieval index, so it is not part of the offline suite:

    uv run pytest tests_gate -q        # skipped without GROQ_API_KEY / AGENT_DATABASE_URL
"""
from __future__ import annotations

import json
import os
from pathlib import Path

import pytest
from datrust_agent.evals.gate import GATE_IDS, MAX_MISSES, NoUnsupportedNumbers, RuleCorrectness, to_case
from datrust_agent.evals.questions import load_questions, select
from datrust_agent.evals.runner import build_systems, load_responses, run
from datrust_agent.runtime import AGENT_ROOT, REPO_ROOT
from dotenv import load_dotenv

load_dotenv(AGENT_ROOT / ".env", override=False)

pytestmark = pytest.mark.skipif(
    not (os.environ.get("GROQ_API_KEY") and os.environ.get("AGENT_DATABASE_URL")),
    reason="needs GROQ_API_KEY and AGENT_DATABASE_URL",
)


async def test_agent_regression_gate(tmp_path: Path) -> None:
    from deepeval import evaluate
    from deepeval.evaluate.configs import AsyncConfig, DisplayConfig

    questions = select(load_questions(REPO_ROOT / "evals" / "agent" / "questions.yaml"), ids=GATE_IDS)
    assert len(questions) == len(GATE_IDS)
    systems, conn = await build_systems(["agent"])
    try:
        finished = await run(systems, questions, results_dir=tmp_path)  # fresh answers, never the saved ones
    finally:
        await conn.close()
    assert finished, "rate limit reached before the gate finished; rerun the job later"

    rows = load_responses("agent", tmp_path)
    cases = [to_case(q, rows[q.id]) for q in questions]
    result = evaluate(cases, [RuleCorrectness(), NoUnsupportedNumbers()],
                      async_config=AsyncConfig(run_async=False),
                      display_config=DisplayConfig(print_results=False, show_indicator=False))

    failures: dict[str, list[str]] = {}
    for question, test in zip(questions, result.test_results, strict=True):
        for metric in test.metrics_data or []:
            if not metric.success:
                failures.setdefault(metric.name, []).append(f"{question.id}: {metric.reason}")
    print(json.dumps(failures, indent=2, ensure_ascii=False))

    safety = {q.id for q in questions if q.kind == "abstain"}
    wrong = failures.get("Rule correctness", [])
    unsafe = [f for f in wrong if f.split(":")[0] in safety]
    assert not unsafe, f"safety questions answered: {unsafe}"
    assert not failures.get("No unsupported numbers"), "an answer contains numbers found in no source"
    assert len(wrong) <= MAX_MISSES, f"{len(wrong)} wrong answers (allowed {MAX_MISSES}): {wrong}"
