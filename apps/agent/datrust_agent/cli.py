"""
datrust-agent ask "question" [--dataset ID] [--trace]

Needs AGENT_DATABASE_URL (an index built with datrust-retrieval index) and an
LLM key (GROQ_API_KEY, or MISTRAL_API_KEY with AGENT_LLM_PROVIDER=mistral).
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys

from datrust_agent.runtime import build_runtime


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="datrust-agent", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    ask = sub.add_parser("ask")
    ask.add_argument("question")
    ask.add_argument("--dataset")
    ask.add_argument("--trace", action="store_true", help="print the full trace")
    args = parser.parse_args(argv)
    return asyncio.run(_ask(args.question, args.dataset, args.trace))


async def _ask(question: str, dataset: str | None, show_trace: bool) -> int:
    runtime = await build_runtime()
    try:
        result = await runtime.agent.ask(question, dataset)
    finally:
        await runtime.close()
    out = result.as_dict()
    if not show_trace:
        out["trace"] = {k: v for k, v in out["trace"].items() if k != "steps"}
    print(json.dumps(out, indent=2, ensure_ascii=False, default=str))
    return 0 if result.status in ("answered", "cannot_answer") else 1


if __name__ == "__main__":
    sys.exit(main())
