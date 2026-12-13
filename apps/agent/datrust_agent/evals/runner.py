"""
Run the systems over the question set, resumably.

Free LLM tiers cap tokens per minute and per day (Groq: 8,000 tokens a minute and
1,000 requests a day per model, read from its response headers), and one full run
needs more than a day's quota. So every response is saved as it arrives, in
evals/results/agent/<system>.jsonl, and a rerun only calls the LLM for questions
with no saved answer or whose system or question changed (fingerprint). Hitting a
rate limit stops the run without saving an error, so the next run resumes there.

The saved responses are committed: the reported numbers can be recomputed and
inspected without spending a token.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from psycopg import AsyncConnection
from query_engine.engine import QueryEngine
from query_engine.policy import load_registry

from datrust_agent.evals.questions import Question
from datrust_agent.evals.systems import AgentSystem, RagSystem, Response, System, _digest, dumps
from datrust_agent.llm import OpenAICompatibleChat
from datrust_agent.retrieval import store
from datrust_agent.retrieval.models import FastEmbedEmbedder
from datrust_agent.retrieval.search import Retriever
from datrust_agent.runtime import AGENT_ROOT, REPO_ROOT
from datrust_agent.tools import EngineQueryTool, RetrieverSearcher

RESULTS_DIR = REPO_ROOT / "evals" / "results" / "agent"
SYSTEMS = ("naive_rag", "hybrid_rag", "agent")


def results_path(system: str, results_dir: Path = RESULTS_DIR) -> Path:
    return results_dir / f"{system}.jsonl"


def load_responses(system: str, results_dir: Path = RESULTS_DIR) -> dict[str, dict[str, Any]]:
    path = results_path(system, results_dir)
    if not path.exists():
        return {}
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    return {row["qid"]: row for row in rows}


def save_responses(system: str, rows: dict[str, dict[str, Any]], results_dir: Path = RESULTS_DIR) -> None:
    path = results_path(system, results_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [json.dumps(rows[qid], ensure_ascii=False, default=str) for qid in sorted(rows)]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def fingerprint(system: System, question: Question) -> str:
    return _digest(system.fingerprint(), question.question)


async def run(systems: list[System], questions: list[Question], *, force: bool = False,
              results_dir: Path = RESULTS_DIR) -> bool:
    """Answer every question with every system. Returns False if a rate limit stopped the run."""
    for system in systems:
        saved = load_responses(system.name, results_dir)
        todo = [q for q in questions
                if force or saved.get(q.id, {}).get("fingerprint") != fingerprint(system, q)
                or saved[q.id]["status"] == "error"]
        print(f"{system.name}: {len(questions) - len(todo)} saved, {len(todo)} to run", flush=True)
        for question in todo:
            response: Response = await system.run(question.id, question.question)
            if response.rate_limited:
                print(f"  {question.id}: rate limit reached; saved progress, rerun later to resume\n"
                      f"  provider said: {(response.error or '')[:300]}", flush=True)
                return False
            response.fingerprint = fingerprint(system, question)
            saved[question.id] = json.loads(dumps(response))
            save_responses(system.name, saved, results_dir)
            print(f"  {question.id}: {response.status:9} {response.latency_ms:7.0f} ms "
                  f"{response.input_tokens + response.output_tokens:6} tok", flush=True)
    return True


async def build_systems(names: list[str]) -> tuple[list[System], AsyncConnection]:
    load_dotenv(AGENT_ROOT / ".env", override=False)
    url = os.environ.get("AGENT_DATABASE_URL")
    if not url:
        raise RuntimeError("AGENT_DATABASE_URL is not set (Postgres with pgvector, see datrust-retrieval index)")
    conn = await store.connect(url)
    embedder = FastEmbedEmbedder()
    await store.check_model(conn, embedder.name)
    retriever = Retriever(conn, embedder)
    llm = OpenAICompatibleChat()
    data_dir = Path(os.environ.get("AGENT_DATA_DIR", REPO_ROOT / "data"))
    policies = Path(os.environ.get("AGENT_POLICIES", REPO_ROOT / "apps" / "query-engine" / "policies.yaml"))
    engine = QueryEngine(load_registry(data_dir, policies))
    agent_mode = os.environ.get("AGENT_RETRIEVAL_MODE", "vector")
    built: dict[str, System] = {
        "naive_rag": RagSystem("naive_rag", retriever, "vector", llm),
        "hybrid_rag": RagSystem("hybrid_rag", retriever, "hybrid", llm),
        "agent": AgentSystem(llm, RetrieverSearcher(retriever, agent_mode), EngineQueryTool(engine),  # type: ignore[arg-type]
                             agent_mode),
    }
    return [built[n] for n in names], conn
