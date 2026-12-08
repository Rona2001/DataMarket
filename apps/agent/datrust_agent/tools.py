"""
The agent's two tools, behind protocols so the graph never depends on how
they are implemented (tests use in-memory fakes).

  Searcher   finds dataset and column chunks (hybrid retrieval)
  QueryTool  runs SQL through the sandboxed query engine, always in preview
             mode: the agent answers buyers before purchase, so it can only
             ever see aggregates over groups of at least k rows.
"""
from __future__ import annotations

import asyncio
from dataclasses import dataclass
from typing import Any, Protocol

from query_engine.engine import QueryEngine, QueryFailed, QueryTimeout
from query_engine.validate import PolicyViolation

from datrust_agent.retrieval.search import Mode, Retriever
from datrust_agent.retrieval.store import Hit


@dataclass(frozen=True)
class QueryOutcome:
    ok: bool
    sql: str
    columns: list[str]
    rows: list[list[Any]]
    error_code: str | None = None
    message: str | None = None
    suppressed_groups: int = 0
    truncated: bool = False
    dataset: str | None = None


class Searcher(Protocol):
    async def search(self, query: str, k: int, dataset_id: str | None = None) -> list[Hit]: ...


class QueryTool(Protocol):
    def schema(self, dataset_ids: list[str]) -> dict[str, dict[str, str]]: ...

    async def run(self, sql: str) -> QueryOutcome: ...


class RetrieverSearcher:
    def __init__(self, retriever: Retriever, mode: Mode = "vector") -> None:
        self.retriever = retriever
        self.mode = mode

    async def search(self, query: str, k: int, dataset_id: str | None = None) -> list[Hit]:
        # Retrieval is cheap (61 chunks); filter after the fact rather than in SQL.
        hits = await self.retriever.search(query, mode=self.mode, k=k if dataset_id is None else 60)
        if dataset_id is not None:
            hits = [h for h in hits if h.dataset_id == dataset_id][:k]
        return hits


class EngineQueryTool:
    def __init__(self, engine: QueryEngine) -> None:
        self.engine = engine

    def schema(self, dataset_ids: list[str]) -> dict[str, dict[str, str]]:
        described = self.engine.describe()
        return {d: {c: a for c, a in described[d].items() if a != "hidden"} for d in dataset_ids if d in described}

    async def run(self, sql: str) -> QueryOutcome:
        try:
            # DuckDB is blocking: keep it off the event loop.
            result = await asyncio.to_thread(self.engine.run, sql, "preview")
        except PolicyViolation as exc:
            return QueryOutcome(False, sql, [], [], exc.code, exc.message)
        except (QueryTimeout, QueryFailed) as exc:
            return QueryOutcome(False, sql, [], [], type(exc).__name__, str(exc))
        return QueryOutcome(True, result.executed_sql, result.columns, result.rows,
                            suppressed_groups=result.suppressed_groups, truncated=result.truncated,
                            dataset=result.dataset)
