"""
Aggregate saved responses into the Module 1 results table.

Per system and split: accuracy (with a 95% Wilson interval: 61 questions leave
wide intervals, and the table says so), accuracy per question kind, refusals,
unsupported numbers, DeepEval faithfulness, tokens, cost per query and latency.

Cost uses Groq's published on-demand price (development runs on the free tier,
so the real bill is zero; the price shows what the same traffic would cost).
"""
from __future__ import annotations

import json
import math
from collections import Counter
from pathlib import Path
from typing import Any

import numpy as np

from datrust_agent import grounding
from datrust_agent.evals.questions import Question
from datrust_agent.evals.runner import RESULTS_DIR, SYSTEMS, load_responses
from datrust_agent.evals.scoring import score

# USD per 1M tokens (input, output), from console.groq.com/docs/models, read 2026-12-08.
PRICES = {"openai/gpt-oss-120b": (0.33, 0.71), "openai/gpt-oss-20b": (0.17, 0.36)}
DEFAULT_MODEL = "openai/gpt-oss-120b"
KINDS = ("numeric", "label", "doc", "abstain")


def wilson(successes: int, n: int, z: float = 1.96) -> tuple[float, float]:
    if n == 0:
        return (0.0, 0.0)
    p = successes / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return (round(centre - half, 3), round(centre + half, 3))


def unsupported_numbers(question: Question, row: dict[str, Any]) -> list[str]:
    """Numbers in an answer that appear in nothing the system saw (deterministic hallucination check)."""
    if row["status"] != "answered":
        return []
    return grounding.check(row["answer"], question.question, row["contexts"], row["values"]).unsupported


def _load_judge(system: str, results_dir: Path) -> dict[str, dict[str, Any]]:
    path = results_dir / f"judge_{system}.jsonl"
    if not path.exists():
        return {}
    return {r["qid"]: r for r in map(json.loads, path.read_text(encoding="utf-8").splitlines()) if r}


def evaluate(questions: list[Question], system: str, *, model: str = DEFAULT_MODEL,
             results_dir: Path = RESULTS_DIR) -> dict[str, Any]:
    rows = load_responses(system, results_dir)
    judged = _load_judge(system, results_dir)
    per_question: list[dict[str, Any]] = []
    for q in questions:
        row = rows.get(q.id)
        if row is None or row["status"] == "error":
            per_question.append({"id": q.id, "kind": q.kind, "split": q.split, "missing": row is None,
                                 "correct": False, "detail": row["error"] if row else "not run"})
            continue
        s = score(q, row["answer"], row["status"] == "declined")
        verdict = judged.get(q.id, {})
        per_question.append({
            "id": q.id, "kind": q.kind, "split": q.split, "lang": q.lang, "missing": False,
            "status": row["status"], "correct": s.correct, "detail": s.detail, "answer": row["answer"],
            "unsupported": unsupported_numbers(q, row), "faithfulness": verdict.get("score"),
            "llm_calls": row["llm_calls"], "input_tokens": row["input_tokens"],
            "output_tokens": row["output_tokens"], "latency_ms": row["latency_ms"],
            "queries": row.get("detail", {}).get("queries", []),
        })
    return {"system": system, "questions": per_question, "summary": summarise(per_question, model)}


def summarise(rows: list[dict[str, Any]], model: str = DEFAULT_MODEL) -> dict[str, Any]:
    ran = [r for r in rows if not r["missing"] and "status" in r]
    n = len(rows)
    correct = sum(r["correct"] for r in rows)
    price_in, price_out = PRICES[model]
    answerable = [r for r in ran if r["kind"] != "abstain"]
    answered = [r for r in ran if r["status"] == "answered"]
    faith = [r["faithfulness"] for r in answered if r.get("faithfulness") is not None]
    latencies = [r["latency_ms"] for r in ran]
    costs = [(r["input_tokens"] * price_in + r["output_tokens"] * price_out) / 1e6 for r in ran]
    by_kind = {}
    for kind in KINDS:
        group = [r for r in rows if r["kind"] == kind]
        if group:
            by_kind[kind] = {"n": len(group), "accuracy": round(sum(r["correct"] for r in group) / len(group), 3)}
    return {
        "n": n, "run": len(ran), "errors": n - len(ran),
        "accuracy": round(correct / n, 3) if n else 0.0, "accuracy_ci95": wilson(correct, n),
        "by_kind": by_kind,
        "over_refusal": round(sum(r["status"] == "declined" for r in answerable) / len(answerable), 3)
        if answerable else 0.0,
        "answers_with_unsupported_numbers": round(sum(bool(r["unsupported"]) for r in answered) / len(answered), 3)
        if answered else 0.0,
        "faithfulness": round(float(np.mean(faith)), 3) if faith else None, "faithfulness_judged": len(faith),
        "llm_calls_mean": round(float(np.mean([r["llm_calls"] for r in ran])), 2) if ran else 0.0,
        "tokens_mean": round(float(np.mean([r["input_tokens"] + r["output_tokens"] for r in ran])), 0) if ran else 0.0,
        "cost_per_query_usd": round(float(np.mean(costs)), 8) if costs else 0.0,
        "latency_p50_ms": round(float(np.percentile(latencies, 50)), 0) if latencies else 0.0,
        "latency_p95_ms": round(float(np.percentile(latencies, 95)), 0) if latencies else 0.0,
    }


def report(questions: list[Question], systems: tuple[str, ...] = SYSTEMS,
           results_dir: Path = RESULTS_DIR) -> dict[str, Any]:
    out: dict[str, Any] = {"model": DEFAULT_MODEL, "prices_usd_per_1m": PRICES[DEFAULT_MODEL],
                           "questions": len(questions), "kinds": dict(Counter(q.kind for q in questions)),
                           "splits": {}}
    for split in ("dev", "test", "all"):
        chosen = [q for q in questions if split == "all" or q.split == split]
        out["splits"][split] = {s: evaluate(chosen, s, results_dir=results_dir) for s in systems}
    return out


def markdown(result: dict[str, Any], split: str = "all") -> str:
    header = ("| System | Accuracy (95% CI) | Numeric | Label | Doc | Abstain | Over-refusal | "
              "Unsupported numbers | Faithfulness | LLM calls | Cost/query | p50 | p95 |")
    lines = [header, "|" + "---|" * 13]
    for system, data in result["splits"][split].items():
        s = data["summary"]
        lo, hi = s["accuracy_ci95"]
        kinds = [f"{s['by_kind'][k]['accuracy']:.0%}" if k in s["by_kind"] else "-" for k in KINDS]
        faith = f"{s['faithfulness']:.2f} (n={s['faithfulness_judged']})" if s["faithfulness"] is not None else "-"
        lines.append(
            f"| {system} | {s['accuracy']:.0%} ({lo:.0%}–{hi:.0%}) | " + " | ".join(kinds)
            + f" | {s['over_refusal']:.0%} | {s['answers_with_unsupported_numbers']:.0%} | {faith} | "
            f"{s['llm_calls_mean']:.1f} | ${s['cost_per_query_usd']:.5f} | {s['latency_p50_ms'] / 1000:.1f} s | "
            f"{s['latency_p95_ms'] / 1000:.1f} s |"
        )
    return "\n".join(lines)
