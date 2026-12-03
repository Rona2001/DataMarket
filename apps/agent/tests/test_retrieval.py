import json
from pathlib import Path

import pytest
from datrust_agent.retrieval import store
from datrust_agent.retrieval.chunks import chunks_from_card, corpus_fingerprint, load_chunks
from datrust_agent.retrieval.metrics import LabelledQuery, QueryResult, summarise
from datrust_agent.retrieval.models import HashEmbedder, OverlapReranker
from datrust_agent.retrieval.search import Retriever, datasets, rrf
from datrust_agent.retrieval.store import Hit, IndexMismatch
from datrust_agent.retrieval.text import fold
from psycopg import AsyncConnection

from tests.conftest import CARDS


async def build(conn: AsyncConnection) -> Retriever:
    chunks = [c for card in CARDS for c in chunks_from_card(card)]
    embedder = HashEmbedder()
    await store.rebuild(conn, chunks, embedder.embed([c.text for c in chunks]), model=embedder.name,
                        dim=embedder.dim, fingerprint=corpus_fingerprint(chunks))
    return Retriever(conn, embedder, OverlapReranker())


# ── Chunking ──────────────────────────────────────────────────────────────────

def test_one_dataset_chunk_plus_one_per_column() -> None:
    chunks = chunks_from_card(CARDS[1])
    assert [c.id for c in chunks] == ["accidents#dataset", "accidents#col:lum", "accidents#col:atm"]
    lum = chunks[1]
    assert lum.text.startswith("Accidents corporels de la circulation routière: column lum")
    assert "nuit sans éclairage public" in lum.text and "most frequent: 1 (66.0%)" in lum.text


def test_fingerprint_changes_with_text() -> None:
    chunks = chunks_from_card(CARDS[0])
    edited = chunks_from_card({**CARDS[0], "description": "changed"})
    assert corpus_fingerprint(chunks) != corpus_fingerprint(edited)


def test_load_chunks_requires_cards(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError, match="run the ingestion pipeline"):
        load_chunks(tmp_path)
    (tmp_path / "a.json").write_text(json.dumps(CARDS[2]))
    assert len(load_chunks(tmp_path)) == 2


def test_fold_strips_accents_and_case() -> None:
    assert fold("Électricité Hauts-de-France") == "electricite hauts-de-france"


# ── Fusion ────────────────────────────────────────────────────────────────────

def hit(cid: str) -> Hit:
    return Hit(cid, cid.split("#")[0], "dataset", None, cid, 0.0)


def test_rrf_rewards_agreement_between_lists() -> None:
    lexical = [hit("a#1"), hit("b#1"), hit("c#1")]
    vector = [hit("d#1"), hit("b#1"), hit("e#1")]
    fused = rrf([lexical, vector])
    # 2nd in both lists (2/62) beats 1st in only one (1/61): agreement wins.
    assert fused[0].chunk_id == "b#1" and fused[0].score == pytest.approx(2 / 62)
    assert {h.chunk_id for h in fused} == {"a#1", "b#1", "c#1", "d#1", "e#1"}


def test_datasets_collapse_keeps_best_chunk_order() -> None:
    ranked = datasets([hit("x#col:a"), hit("y#dataset"), hit("x#dataset")])
    assert [d.dataset_id for d in ranked] == ["x", "y"]


# ── Store and search on real Postgres ─────────────────────────────────────────

async def test_lexical_search_is_accent_and_language_insensitive(conn: AsyncConnection) -> None:
    await build(conn)
    hits = await store.lexical(conn, "eclairage NUIT", 5)  # no accents, upper case
    assert hits[0].chunk_id == "accidents#col:lum"


async def test_lexical_terms_are_ored_so_long_questions_still_match(conn: AsyncConnection) -> None:
    await build(conn)
    hits = await store.lexical(conn, "what is the unemployment situation in my imaginary country", 5)
    assert hits and hits[0].dataset_id == "unemployment"


async def test_stopwords_of_either_language_never_match(conn: AsyncConnection) -> None:
    """Regression: French function words survived the English stemmer and matched every
    French chunk, burying the right answer (eval query q18)."""
    await build(conn)
    assert await store.lexical(conn, "de la au the of", 5) == []
    # "la", "et", "de" used to match the French station chunk; only content words may match now.
    hits = await store.lexical(conn, "la nuit et la pluie de la route", 10)
    assert hits and {h.dataset_id for h in hits} == {"accidents"}


async def test_lexical_query_with_quotes_and_operators_is_safe(conn: AsyncConnection) -> None:
    await build(conn)
    await store.lexical(conn, "l'éclairage | !(nuit) & 'drop table' ; --", 5)  # must not raise


@pytest.mark.parametrize("mode", ["lexical", "vector", "hybrid", "hybrid_rerank"])
async def test_every_mode_finds_the_codebook_column(conn: AsyncConnection, mode: str) -> None:
    retriever = await build(conn)
    hits = await retriever.search("accidents la nuit sans éclairage public", mode=mode, k=3)  # type: ignore[arg-type]
    assert hits[0].dataset_id == "accidents"


async def test_rebuild_replaces_the_index_and_records_the_model(conn: AsyncConnection) -> None:
    await build(conn)
    await build(conn)
    meta = await store.meta(conn)
    assert meta["model"] == "hash-64" and meta["chunks"] == str(sum(len(c["columns"]) + 1 for c in CARDS))


async def test_querying_with_another_model_is_refused(conn: AsyncConnection) -> None:
    await build(conn)
    await store.check_model(conn, "hash-64")
    with pytest.raises(IndexMismatch, match="rebuild the index"):
        await store.check_model(conn, "another-model")


async def test_rerank_mode_without_reranker_fails_clearly(conn: AsyncConnection) -> None:
    retriever = await build(conn)
    with pytest.raises(ValueError, match="needs a reranker"):
        await Retriever(conn, retriever.embedder).search("x", mode="hybrid_rerank")


# ── Metrics ───────────────────────────────────────────────────────────────────

def test_metrics_on_known_rankings() -> None:
    q1 = LabelledQuery(id="1", query="a", tags=["en"], datasets=["x"], columns=["x.c"])
    q2 = LabelledQuery(id="2", query="b", tags=["fr"], datasets=["y", "z"])
    results = [
        QueryResult(q1, ["w", "x"], ["x.c"], 10.0),  # relevant at rank 2
        QueryResult(q2, ["y", "w", "z"], [], 30.0),  # 1 of 2 at rank 1, both by rank 3
    ]
    s = summarise(results)
    assert s["recall@1"] == 0.25 and s["recall@3"] == 1.0
    assert s["mrr"] == 0.75 and s["column_hit@5"] == 1.0
    assert s["latency_p50_ms"] == 20.0
