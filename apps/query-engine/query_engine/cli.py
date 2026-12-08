"""
datrust-query describe                         # datasets and column access levels
datrust-query run "SELECT ..." [--mode preview|licensed]

Prints JSON: the result, or the refusal with its stable code.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from query_engine.engine import QueryEngine, QueryFailed, QueryTimeout
from query_engine.policy import load_registry
from query_engine.validate import PolicyViolation

PACKAGE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = PACKAGE_ROOT.parents[1]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="datrust-query", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data-dir", type=Path, default=REPO_ROOT / "data")
    parser.add_argument("--policies", type=Path, default=PACKAGE_ROOT / "policies.yaml")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("describe")
    run = sub.add_parser("run")
    run.add_argument("sql")
    run.add_argument("--mode", choices=["preview", "licensed"], default="preview")
    args = parser.parse_args(argv)

    engine = QueryEngine(load_registry(args.data_dir, args.policies))
    if args.command == "describe":
        print(json.dumps(engine.describe(), indent=2))
        return 0
    try:
        output = {"ok": True, **engine.run(args.sql, args.mode).as_dict()}
        code = 0
    except PolicyViolation as exc:
        output, code = {"ok": False, "error": exc.code, "message": exc.message}, 2
    except (QueryTimeout, QueryFailed) as exc:
        output, code = {"ok": False, "error": type(exc).__name__, "message": str(exc)}, 1
    print(json.dumps(output, indent=2, ensure_ascii=False))
    return code


if __name__ == "__main__":
    sys.exit(main())
