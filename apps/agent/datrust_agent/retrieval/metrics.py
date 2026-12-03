"""
Retrieval metrics over a labelled query set.

  recall@k       share of the relevant datasets found in the top-k datasets
  mrr            1 / rank of the first relevant dataset (0 if absent from the results)
  column_hit@k   a relevant column chunk is in the top-k chunks (queries that label columns)
  latency        p50 / p95 per query, embedding and reranking included

Dataset ranks come from collapsing chunk hits to their dataset (best chunk wins).
"""
from __future__ import annotations

import statistics
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, ConfigDict

from datrust_agent.retrieval.search import Mode, Retriever, datasets

KS = (1, 3, 5)
COLUMN_K = 5
RESULT_DEPTH = 30


class LabelledQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    id: str
    query: str
    tags: list[str]
    datasets: list[str]
    columns: list[str] = []


def load_queries(path: Path) -> list[LabelledQuery]:
    return [LabelledQuery.model_validate(q) for q in yaml.safe_load(path.read_text(encoding="utf-8"))["queries"]]


@dataclass
class QueryResult:
    query: LabelledQuery
    ranked_datasets: list[str]
    ranked_columns: list[str]
    latency_ms: float

    def recall(self, k: int) -> float:
        return len(set(self.ranked_datasets[:k]) & set(self.query.datasets)) / len(self.query.datasets)

    def reciprocal_rank(self) -> float:
        for rank, dataset_id in enumerate(self.ranked_datasets, start=1):
            if dataset_id in self.query.datasets:
                return 1.0 / rank
        return 0.0

    def column_hit(self, k: int = COLUMN_K) -> float | None:
        if not self.query.columns:
            return None
        return 1.0 if set(self.ranked_columns[:k]) & set(self.query.columns) else 0.0


async def run_query(retriever: Retriever, query: LabelledQuery, mode: Mode) -> QueryResult:
    start = time.perf_counter()
    hits = await retriever.search(query.query, mode=mode, k=RESULT_DEPTH)
    latency = (time.perf_counter() - start) * 1000
    columns = [f"{h.dataset_id}.{h.column}" for h in hits if h.kind == "column"]
    return QueryResult(query, [d.dataset_id for d in datasets(hits)], columns, latency)


def summarise(results: list[QueryResult]) -> dict[str, Any]:
    def mean(values: list[float]) -> float:
        return round(statistics.fmean(values), 3) if values else float("nan")

    column_scores = [s for r in results if (s := r.column_hit()) is not None]
    latencies = sorted(r.latency_ms for r in results)
    p95_index = max(0, round(0.95 * len(latencies)) - 1)
    summary: dict[str, Any] = {f"recall@{k}": mean([r.recall(k) for r in results]) for k in KS}
    summary["mrr"] = mean([r.reciprocal_rank() for r in results])
    summary[f"column_hit@{COLUMN_K}"] = mean(column_scores)
    summary["latency_p50_ms"] = round(statistics.median(latencies), 1)
    summary["latency_p95_ms"] = round(latencies[p95_index], 1)
    summary["queries"] = len(results)
    return summary


def by_tag(results: list[QueryResult]) -> dict[str, dict[str, Any]]:
    tags = sorted({t for r in results for t in r.query.tags})
    out = {}
    for tag in tags:
        subset = [r for r in results if tag in r.query.tags]
        out[tag] = {"queries": len(subset), "recall@1": round(statistics.fmean(r.recall(1) for r in subset), 3),
                    "mrr": round(statistics.fmean(r.reciprocal_rank() for r in subset), 3)}
    return out


def failures(results: list[QueryResult], k: int = 1) -> list[dict[str, Any]]:
    """Queries whose top-k misses every relevant dataset: the input to error analysis."""
    return [
        {"id": r.query.id, "query": r.query.query, "expected": r.query.datasets, "got": r.ranked_datasets[:3]}
        for r in results
        if r.recall(k) == 0
    ]
