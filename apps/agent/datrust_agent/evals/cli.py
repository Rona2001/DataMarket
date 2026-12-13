"""
datrust-eval run    [--systems ...] [--split dev|test|all] [--ids n01 ...] [--force]
datrust-eval judge  [--systems ...] [--split ...]
datrust-eval report [--split ...]          # writes evals/results/agent.json, prints the table

Runs resume: saved answers are reused unless the system or the question changed.
The held-out split (test) is meant to be run once, after the dev split is final.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys

from dotenv import load_dotenv

from datrust_agent.evals.questions import Question, load_questions, select
from datrust_agent.evals.runner import SYSTEMS, build_systems, run
from datrust_agent.runtime import AGENT_ROOT, REPO_ROOT

QUESTIONS = REPO_ROOT / "evals" / "agent" / "questions.yaml"
SUMMARY = REPO_ROOT / "evals" / "results" / "agent.json"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="datrust-eval", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    for name in ("run", "judge", "report"):
        cmd = sub.add_parser(name)
        cmd.add_argument("--split", choices=["dev", "test", "all"], default="dev" if name != "report" else "all")
        cmd.add_argument("--systems", nargs="+", choices=SYSTEMS, default=list(SYSTEMS))
        cmd.add_argument("--ids", nargs="+")
        if name == "run":
            cmd.add_argument("--force", action="store_true", help="ignore saved answers")
    args = parser.parse_args(argv)
    load_dotenv(AGENT_ROOT / ".env", override=False)
    questions = select(load_questions(QUESTIONS), args.split, args.ids)

    if args.command == "run":
        return asyncio.run(_run(args.systems, questions, args.force))
    if args.command == "judge":
        return asyncio.run(_judge(args.systems, questions))

    from datrust_agent.evals.report import markdown, report
    result = report(questions, tuple(args.systems))
    SUMMARY.parent.mkdir(parents=True, exist_ok=True)
    SUMMARY.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    for split in ("dev", "test", "all"):
        print(f"\n### {split}\n\n{markdown(result, split)}")
    return 0


async def _run(systems: list[str], questions: list[Question], force: bool) -> int:
    built, conn = await build_systems(systems)
    try:
        finished = await run(built, questions, force=force)
    finally:
        await conn.close()
    return 0 if finished else 3


async def _judge(systems: list[str], questions: list[Question]) -> int:
    from datrust_agent.evals.judge import judge
    for system in systems:
        if not await judge(system, questions):
            return 3
    return 0


if __name__ == "__main__":
    sys.exit(main())
