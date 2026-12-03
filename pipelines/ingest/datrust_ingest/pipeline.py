"""One source end to end: fetch -> parse -> validate -> profile -> score -> Parquet + card."""
from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any, Literal

import httpx

from datrust_ingest.card import build_card
from datrust_ingest.fetch import Lockfile, MirrorLike, fetch
from datrust_ingest.manifest import Source
from datrust_ingest.parse import parse
from datrust_ingest.profile import profile_dataset
from datrust_ingest.quality import score
from datrust_ingest.validate import validate


@dataclass(frozen=True)
class Layout:
    """Where artefacts live. Everything under data/ is regenerated, never committed."""

    root: Path

    @property
    def raw(self) -> Path:
        return self.root / "raw"

    @property
    def parquet(self) -> Path:
        return self.root / "parquet"

    @property
    def cards(self) -> Path:
        return self.root / "cards"

    @property
    def catalog(self) -> Path:
        return self.root / "catalog.json"


@dataclass
class Result:
    source_id: str
    ok: bool
    card: dict[str, Any] | None
    errors: list[str]
    from_cache: bool = False
    from_mirror: bool = False


def run_source(
    source: Source,
    layout: Layout,
    lock: Lockfile,
    *,
    update_lock: bool = False,
    offline: bool = False,
    client: httpx.Client | None = None,
    mirror: MirrorLike | None = None,
    prefer: Literal["publisher", "snapshot"] = "publisher",
) -> Result:
    fetched = fetch(
        source, layout.raw, lock,
        update_lock=update_lock, offline=offline, client=client, mirror=mirror, prefer=prefer,
    )
    parsed = parse(source, fetched.path.read_bytes())
    validation = validate(source, parsed)
    if not validation.ok:
        return Result(source.id, False, None, validation.errors, fetched.from_cache, fetched.from_mirror)

    entry = lock.entries[source.id]
    as_of = date.fromisoformat(entry.fetched_at[:10])
    profile = profile_dataset(source, parsed.frame)
    quality = score(source, parsed, validation, as_of)

    layout.parquet.mkdir(parents=True, exist_ok=True)
    layout.cards.mkdir(parents=True, exist_ok=True)
    parquet_path = layout.parquet / f"{source.id}.parquet"
    parsed.frame.to_parquet(parquet_path, index=False)

    card = build_card(
        source, profile, quality, validation, entry, parsed.source_meta,
        parquet_path=str(parquet_path.relative_to(layout.root)),
    )
    (layout.cards / f"{source.id}.json").write_text(
        json.dumps(card, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    return Result(source.id, True, card, [], fetched.from_cache, fetched.from_mirror)


def write_catalog(layout: Layout, results: list[Result], source_ids: list[str]) -> None:
    """
    Index of every dataset that has a card on disk, plus this run's failures.

    Built from the cards directory (not only this run), so `--only` refreshes
    one entry without dropping the others.
    """
    failed_now = {r.source_id: r.errors for r in results if not r.ok}
    entries = []
    for source_id in source_ids:
        path = layout.cards / f"{source_id}.json"
        if source_id in failed_now or not path.is_file():
            continue
        card = json.loads(path.read_text(encoding="utf-8"))
        entries.append(
            {
                "id": card["id"],
                "title": card["title"],
                "domain": card["domain"],
                "language": card["language"],
                "license": card["license"]["name"],
                "rows": card["row_count"],
                "quality_score": card["quality"]["score"],
                "sha256": card["provenance"]["sha256"],
                "card": f"cards/{card['id']}.json",
                "parquet": card["artefacts"]["parquet"],
            }
        )
    failed = [{"id": i, "errors": e} for i, e in failed_now.items()]
    layout.catalog.write_text(
        json.dumps({"datasets": entries, "failed": failed}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
