"""Wire the real components together: Postgres retrieval, query engine, LLM."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv
from psycopg import AsyncConnection
from query_engine.engine import QueryEngine
from query_engine.policy import load_registry

from datrust_agent.graph import DataAgent
from datrust_agent.llm import ChatModel, OpenAICompatibleChat
from datrust_agent.retrieval import store
from datrust_agent.retrieval.models import FastEmbedEmbedder, FastEmbedReranker
from datrust_agent.retrieval.search import Mode, Retriever
from datrust_agent.tools import EngineQueryTool, RetrieverSearcher

REPO_ROOT = Path(__file__).resolve().parents[3]
AGENT_ROOT = REPO_ROOT / "apps" / "agent"


@dataclass
class Runtime:
    agent: DataAgent
    conn: AsyncConnection

    async def close(self) -> None:
        await self.conn.close()


async def build_runtime(llm: ChatModel | None = None) -> Runtime:
    # Local secrets (LLM key, database URL) live in apps/agent/.env, which git ignores.
    # Real environment variables win over the file.
    load_dotenv(AGENT_ROOT / ".env", override=False)
    url = os.environ.get("AGENT_DATABASE_URL")
    if not url:
        raise RuntimeError("AGENT_DATABASE_URL is not set (Postgres with pgvector, see datrust-retrieval index)")
    mode: Mode = os.environ.get("AGENT_RETRIEVAL_MODE", "vector")  # type: ignore[assignment]
    conn = await store.connect(url)
    embedder = FastEmbedEmbedder()
    await store.check_model(conn, embedder.name)
    retriever = Retriever(conn, embedder, FastEmbedReranker() if mode == "hybrid_rerank" else None)
    data_dir = Path(os.environ.get("AGENT_DATA_DIR", REPO_ROOT / "data"))
    policies = Path(os.environ.get("AGENT_POLICIES", REPO_ROOT / "apps" / "query-engine" / "policies.yaml"))
    engine = QueryEngine(load_registry(data_dir, policies))
    agent = DataAgent(llm or OpenAICompatibleChat(), RetrieverSearcher(retriever, mode), EngineQueryTool(engine))
    return Runtime(agent, conn)
