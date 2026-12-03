"""
datrust-retrieval index                      # (re)build the index from data/cards
datrust-retrieval search "question" [--mode hybrid_rerank]
datrust-retrieval eval [--modes ...] [--out evals/results/retrieval.json]

Database: AGENT_DATABASE_URL (a Postgres with pgvector). Locally:
`python ../api/scripts/dev_db.py` prints one; use database name datrust_agent or any other.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
from pathlib import Path
from typing import Any

from datrust_agent.retrieval import store
from datrust_agent.retrieval.chunks import corpus_fingerprint, load_chunks
from datrust_agent.retrieval.metrics import by_tag, failures, load_queries, run_query, summarise
from datrust_agent.retrieval.models import FastEmbedEmbedder, FastEmbedReranker
from datrust_agent.retrieval.search import MODES, Mode, Retriever

REPO_ROOT = Path(__file__).resolve().parents[4]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="datrust-retrieval", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--db", default=os.environ.get("AGENT_DATABASE_URL"))
    sub = parser.add_subparsers(dest="command", required=True)
    index = sub.add_parser("index")
    index.add_argument("--cards", type=Path, default=REPO_ROOT / "data" / "cards")
    search = sub.add_parser("search")
    search.add_argument("query")
    search.add_argument("--mode", choices=MODES, default="hybrid_rerank")
    search.add_argument("-k", type=int, default=5)
    evaluate = sub.add_parser("eval")
    evaluate.add_argument("--queries", type=Path, default=REPO_ROOT / "evals" / "retrieval" / "queries.yaml")
    evaluate.add_argument("--modes", nargs="+", choices=MODES, default=list(MODES))
    evaluate.add_argument("--out", type=Path, default=REPO_ROOT / "evals" / "results" / "retrieval.json")
    args = parser.parse_args(argv)
    if not args.db:
        parser.error("set AGENT_DATABASE_URL or pass --db")
    return asyncio.run(_dispatch(args))


async def _dispatch(args: argparse.Namespace) -> int:
    conn = await store.connect(args.db)
    try:
        if args.command == "index":
            return await _index(conn, args.cards)
        embedder = FastEmbedEmbedder()
        await store.check_model(conn, embedder.name)
        needs_reranker = args.command == "eval" and "hybrid_rerank" in args.modes or (
            args.command == "search" and args.mode == "hybrid_rerank"
        )
        retriever = Retriever(conn, embedder, FastEmbedReranker() if needs_reranker else None)
        if args.command == "search":
            for hit in await retriever.search(args.query, mode=args.mode, k=args.k):
                first_line = hit.text.splitlines()[0]
                print(f"{hit.score:8.4f}  {hit.chunk_id:60s} {first_line[:70]}")
            return 0
        return await _eval(retriever, args.queries, args.modes, args.out)
    finally:
        await conn.close()


async def _index(conn: Any, cards: Path) -> int:
    chunks = load_chunks(cards)
    embedder = FastEmbedEmbedder()
    vectors = embedder.embed([c.text for c in chunks])
    await store.rebuild(conn, chunks, vectors, model=embedder.name, dim=embedder.dim,
                        fingerprint=corpus_fingerprint(chunks))
    datasets = len({c.dataset_id for c in chunks})
    print(f"indexed {len(chunks)} chunks from {datasets} datasets with {embedder.name} ({embedder.dim} dims)")
    return 0


async def _eval(retriever: Retriever, queries_path: Path, modes: list[Mode], out: Path) -> int:
    queries = load_queries(queries_path)
    await retriever.search("warm-up", mode="hybrid_rerank" if retriever.reranker else "hybrid")  # load models
    report: dict[str, Any] = {"queries": len(queries), "embedder": retriever.embedder.name,
                              "reranker": retriever.reranker.name if retriever.reranker else None, "modes": {}}
    for mode in modes:
        results = [await run_query(retriever, q, mode) for q in queries]
        report["modes"][mode] = {"summary": summarise(results), "by_tag": by_tag(results),
                                 "failures@1": failures(results)}
        s = report["modes"][mode]["summary"]
        print(f"{mode:14s} recall@1 {s['recall@1']:.3f}  recall@3 {s['recall@3']:.3f}  mrr {s['mrr']:.3f}  "
              f"column_hit@5 {s['column_hit@5']:.3f}  p95 {s['latency_p95_ms']} ms")
    await asyncio.to_thread(_write_json, out, report)
    print(f"-> {out}")
    return 0


def _write_json(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
