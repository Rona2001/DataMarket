"""
Search modes, all over the same index so they can be compared fairly:

  lexical        Postgres full-text only
  vector         embeddings only
  hybrid         reciprocal rank fusion (RRF) of both lists
  hybrid_rerank  hybrid, then a cross-encoder re-scores the top candidates

RRF uses ranks, not scores: ts_rank_cd and cosine similarity live on
different scales, and rank fusion needs no calibration between them.
score(d) = sum over lists of 1 / (k + rank), k = 60 (the value from the
original RRF paper, Cormack et al. 2009).
"""
from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Literal

from psycopg import AsyncConnection

from datrust_agent.retrieval import store
from datrust_agent.retrieval.models import Embedder, Reranker
from datrust_agent.retrieval.store import Hit

Mode = Literal["lexical", "vector", "hybrid", "hybrid_rerank"]
MODES: tuple[Mode, ...] = ("lexical", "vector", "hybrid", "hybrid_rerank")

RRF_K = 60
CANDIDATES = 50  # per list, before fusion
RERANK_TOP = 30  # fused candidates passed to the cross-encoder


@dataclass(frozen=True)
class DatasetHit:
    dataset_id: str
    score: float
    best_chunk: str


def rrf(lists: list[list[Hit]], k: int = RRF_K) -> list[Hit]:
    scores: dict[str, float] = {}
    first: dict[str, Hit] = {}
    for hits in lists:
        for rank, hit in enumerate(hits, start=1):
            scores[hit.chunk_id] = scores.get(hit.chunk_id, 0.0) + 1.0 / (k + rank)
            first.setdefault(hit.chunk_id, hit)
    ordered = sorted(scores, key=lambda cid: (-scores[cid], cid))
    return [replace(first[cid], score=scores[cid]) for cid in ordered]


class Retriever:
    def __init__(self, conn: AsyncConnection, embedder: Embedder, reranker: Reranker | None = None) -> None:
        self.conn = conn
        self.embedder = embedder
        self.reranker = reranker

    async def search(self, query: str, *, mode: Mode = "hybrid_rerank", k: int = 10) -> list[Hit]:
        if mode == "lexical":
            return (await store.lexical(self.conn, query, CANDIDATES))[:k]
        vector_hits = await store.vector(self.conn, self.embedder.embed([query])[0], CANDIDATES)
        if mode == "vector":
            return vector_hits[:k]
        fused = rrf([await store.lexical(self.conn, query, CANDIDATES), vector_hits])
        if mode == "hybrid":
            return fused[:k]
        if self.reranker is None:
            raise ValueError("hybrid_rerank needs a reranker")
        top = fused[:RERANK_TOP]
        scores = self.reranker.score(query, [h.text for h in top])
        reranked = sorted(zip(top, scores, strict=True), key=lambda p: (-p[1], p[0].chunk_id))
        return [replace(hit, score=score) for hit, score in reranked][:k]


def datasets(hits: list[Hit]) -> list[DatasetHit]:
    """Collapse chunk hits to datasets, ranked by their best chunk."""
    seen: dict[str, DatasetHit] = {}
    for hit in hits:
        if hit.dataset_id not in seen:
            seen[hit.dataset_id] = DatasetHit(hit.dataset_id, hit.score, hit.chunk_id)
    return list(seen.values())
