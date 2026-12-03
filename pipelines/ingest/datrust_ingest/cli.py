"""
datrust-ingest run                  # every source, from the pinned snapshot (downloads if not cached)
datrust-ingest run --only ID [...]  # a subset
datrust-ingest run --update-lock    # re-download and re-pin after a publisher update
datrust-ingest run --offline        # cache only, never touch the network
datrust-ingest run --source snapshot   # only the published snapshot, never publishers (CI, evals)
datrust-ingest snapshot pack --out F   # archive every pinned raw file (+ attribution) for the mirror
datrust-ingest list                 # sources in the manifest
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from datrust_ingest.fetch import FetchError, Lockfile, LockMismatch, SnapshotError
from datrust_ingest.manifest import load_manifest
from datrust_ingest.parse import ParseError
from datrust_ingest.pipeline import Layout, Result, run_source, write_catalog
from datrust_ingest.snapshot import Mirror, SnapshotRef, pack

PACKAGE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = PACKAGE_ROOT.parents[1]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="datrust-ingest", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--manifest", type=Path, default=PACKAGE_ROOT / "sources.yaml")
    parser.add_argument("--lock", type=Path, default=PACKAGE_ROOT / "sources.lock.json")
    parser.add_argument("--data-dir", type=Path, default=REPO_ROOT / "data")
    parser.add_argument("--snapshot", type=Path, default=PACKAGE_ROOT / "snapshot.json")
    sub = parser.add_subparsers(dest="command", required=True)
    run = sub.add_parser("run", help="ingest sources")
    run.add_argument("--only", nargs="+", metavar="ID")
    run.add_argument("--update-lock", action="store_true")
    run.add_argument("--offline", action="store_true")
    run.add_argument("--source", choices=["publisher", "snapshot"], default="publisher",
                     help="publisher (default, falls back to the snapshot) or snapshot only")
    snap = sub.add_parser("snapshot", help="mirror archive of the pinned raw files")
    snap_sub = snap.add_subparsers(dest="snapshot_command", required=True)
    pack_cmd = snap_sub.add_parser("pack", help="write the archive")
    pack_cmd.add_argument("--out", type=Path, required=True)
    sub.add_parser("list", help="list sources")
    args = parser.parse_args(argv)

    manifest = load_manifest(args.manifest)
    if args.command == "list":
        for s in manifest.sources:
            print(f"{s.id:34s} {s.language}  {s.license.name:30s} {s.publisher}")
        return 0

    lock = Lockfile(args.lock)
    layout = Layout(args.data_dir)
    if args.command == "snapshot":
        digest = pack(manifest, lock, layout.raw, args.out)
        print(f"{args.out}  sha256 {digest}")
        return 0

    sources = [manifest.get(i) for i in args.only] if args.only else manifest.sources
    ref = SnapshotRef.load(args.snapshot)
    mirror = Mirror(ref, layout.raw / "_snapshot") if ref else None
    results: list[Result] = []
    for source in sources:
        try:
            result = run_source(
                source, layout, lock,
                update_lock=args.update_lock, offline=args.offline, mirror=mirror, prefer=args.source,
            )
        except (FetchError, LockMismatch, ParseError, SnapshotError) as exc:
            result = Result(source.id, False, None, [str(exc)])
        results.append(result)
        _report(result)
    lock.save()
    write_catalog(layout, results, [s.id for s in manifest.sources])

    failed = [r for r in results if not r.ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} datasets published -> {layout.catalog}")
    return 1 if failed else 0


def _report(result: Result) -> None:
    if not result.ok:
        print(f"FAIL  {result.source_id}")
        for error in result.errors:
            print(f"        {error}")
        return
    card = result.card or {}
    quality = card.get("quality", {})
    origin = "cache" if result.from_cache else "snapshot" if result.from_mirror else "download"
    print(
        f"ok    {result.source_id:34s} {card.get('row_count', 0):>7} rows  "
        f"quality {quality.get('score')} ({quality.get('grade')})  [{origin}]"
    )
    for warning in card.get("validation", {}).get("warnings", []):
        print(f"        warning: {warning}")


if __name__ == "__main__":
    sys.exit(main())
