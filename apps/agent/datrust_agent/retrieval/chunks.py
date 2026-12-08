"""
Dataset card -> retrievable chunks.

Two granularities, because the agent needs both:
  dataset  what the dataset is: title, description, publisher, licence,
           coverage and column list. Answers "which dataset?".
  column   one per column: its description (codebooks included), type and
           profile. Answers "which column holds X?", and lets a question about
           "accidents at night" reach the `lum` column through its codebook.

Every chunk repeats the dataset title so it stays meaningful on its own.
Only the card is used: never row-level data.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

ChunkKind = Literal["dataset", "column"]
MAX_GEO_VALUES = 20


@dataclass(frozen=True)
class Chunk:
    id: str
    dataset_id: str
    kind: ChunkKind
    column: str | None
    lang: str
    text: str
    card_sha256: str


def _coverage(card: dict[str, Any]) -> str:
    parts = []
    temporal = card.get("temporal_coverage")
    if temporal:
        parts.append(f"time {temporal['min']} to {temporal['max']} ({temporal['granularity']})")
    geo = card.get("geo_coverage")
    if geo:
        sample = ", ".join(geo["values"][:MAX_GEO_VALUES])
        more = f" and {geo['distinct'] - MAX_GEO_VALUES} more" if geo["distinct"] > MAX_GEO_VALUES else ""
        parts.append(f"{geo['distinct']} distinct {geo['column']} values: {sample}{more}")
    return "; ".join(parts) or "not specified"


def dataset_text(card: dict[str, Any]) -> str:
    columns = ", ".join(c["name"] for c in card["columns"])
    return "\n".join([
        card["title"],
        card["description"],
        f"Publisher: {card['publisher']}. Domain: {card['domain']}. Licence: {card['license']['name']}.",
        f"Rows: {card['row_count']}. Coverage: {_coverage(card)}.",
        f"Columns: {columns}.",
    ])


def column_text(card: dict[str, Any], column: dict[str, Any]) -> str:
    lines = [f"{card['title']}: column {column['name']} ({column['type']})", column["description"]]
    stats = []
    if column.get("min") is not None and column.get("max") is not None:
        stats.append(f"range {column['min']} to {column['max']}")
    if column.get("null_pct"):
        stats.append(f"{column['null_pct']}% empty")
    top = column.get("top_values") or []
    if top:
        stats.append("most frequent: " + ", ".join(f"{t['value']} ({t['pct']}%)" for t in top))
    elif column.get("sample_values"):
        stats.append("examples: " + ", ".join(str(v) for v in column["sample_values"]))
    if stats:
        lines.append("; ".join(stats) + ".")
    return "\n".join(lines)


def chunks_from_card(card: dict[str, Any]) -> list[Chunk]:
    sha = card["provenance"]["sha256"]
    lang = card["language"]
    result = [Chunk(f"{card['id']}#dataset", card["id"], "dataset", None, lang, dataset_text(card), sha)]
    result += [
        Chunk(f"{card['id']}#col:{c['name']}", card["id"], "column", c["name"], lang, column_text(card, c), sha)
        for c in card["columns"]
    ]
    return result


def load_chunks(cards_dir: Path) -> list[Chunk]:
    cards = sorted(cards_dir.glob("*.json"))
    if not cards:
        raise FileNotFoundError(f"no dataset cards in {cards_dir}: run the ingestion pipeline first")
    return [chunk for path in cards for chunk in chunks_from_card(json.loads(path.read_text(encoding="utf-8")))]


def corpus_fingerprint(chunks: list[Chunk]) -> str:
    """Changes whenever any chunk text changes: tells us when the index is stale."""
    digest = hashlib.sha256()
    for chunk in sorted(chunks, key=lambda c: c.id):
        digest.update(chunk.id.encode())
        digest.update(chunk.text.encode())
    return digest.hexdigest()
