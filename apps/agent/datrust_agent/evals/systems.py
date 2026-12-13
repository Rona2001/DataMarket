"""
The three systems compared, behind one interface.

- naive RAG: vector search, top 8 chunks, one LLM call.
- hybrid RAG: lexical + vector search fused with RRF, top 8 chunks, one LLM call.
- agent: the LangGraph agent (search, read, preview-only SQL, grounding).

All three use the same model, the same chunk budget per search and the same rules,
so the difference measured is the agent loop and its query tool.
"""
from __future__ import annotations

import hashlib
import json
import time
from dataclasses import asdict, dataclass, field
from typing import Any, Protocol

from datrust_agent.graph import CHUNKS_PER_SEARCH, DataAgent, is_french
from datrust_agent.llm import ChatModel, LLMError
from datrust_agent.prompts import RAG_SYSTEM, READ_SYSTEM
from datrust_agent.retrieval.search import Mode, Retriever
from datrust_agent.retrieval.store import Hit
from datrust_agent.tools import QueryTool, Searcher


@dataclass
class Response:
    system: str
    qid: str
    status: str            # answered | declined | error
    answer: str
    contexts: list[str]    # chunk texts the system saw (for faithfulness)
    values: list[Any]      # query result values the system saw
    llm_calls: int
    input_tokens: int
    output_tokens: int
    latency_ms: float
    fingerprint: str = ""
    error: str | None = None
    throttled_ms: float = 0.0  # rate-limit waits, excluded from latency_ms
    detail: dict[str, Any] = field(default_factory=dict)

    @property
    def declined(self) -> bool:
        return self.status == "declined"

    @property
    def rate_limited(self) -> bool:
        return self.status == "error" and "429" in (self.error or "")

    def to_json(self) -> dict[str, Any]:
        return asdict(self)


class System(Protocol):
    name: str

    def fingerprint(self) -> str: ...

    async def run(self, qid: str, question: str) -> Response: ...


def _digest(*parts: str) -> str:
    return hashlib.sha256("\n".join(parts).encode()).hexdigest()[:16]


def _language(question: str) -> str:
    return "French" if is_french(question) else "English"


class RagSystem:
    def __init__(self, name: str, retriever: Retriever, mode: Mode, llm: ChatModel) -> None:
        self.name = name
        self.retriever = retriever
        self.mode = mode
        self.llm = llm

    def fingerprint(self) -> str:
        return _digest(self.name, self.mode, str(CHUNKS_PER_SEARCH), self.llm.name, RAG_SYSTEM)

    async def run(self, qid: str, question: str) -> Response:
        start = time.perf_counter()
        throttled = _throttled(self.llm)
        hits = await self.retriever.search(question, mode=self.mode, k=CHUNKS_PER_SEARCH)
        contexts = [h.text for h in hits]
        prompt = "\n\n".join([
            f"QUESTION: {question}", f"ANSWER LANGUAGE: {_language(question)}", "CONTEXT:",
            *[f"[C{i}] ({h.chunk_id})\n{h.text}" for i, h in enumerate(hits, start=1)],
        ])
        try:
            reply = await self.llm.json(RAG_SYSTEM, prompt)
        except LLMError as exc:
            return Response(self.name, qid, "error", "", contexts, [], 1, 0, 0, _ms(start), self.fingerprint(),
                            str(exc))
        declined = reply.data.get("action") != "answer"
        waited = _throttled(self.llm) - throttled
        return Response(
            self.name, qid, "declined" if declined else "answered", str(reply.data.get("answer") or ""),
            contexts, [], 1, reply.input_tokens, reply.output_tokens, round(_ms(start) - waited, 1), self.fingerprint(),
            throttled_ms=round(waited, 1), detail={"citations": reply.data.get("citations") or [], "chunks": [h.chunk_id for h in hits]},
        )


class _RecordingSearcher:
    """Passes searches through and keeps every chunk the agent was shown."""

    def __init__(self, inner: Searcher) -> None:
        self.inner = inner
        self.seen: list[Hit] = []

    async def search(self, query: str, k: int, dataset_id: str | None = None) -> list[Hit]:
        hits = await self.inner.search(query, k, dataset_id)
        self.seen.extend(hits)
        return hits


class AgentSystem:
    name = "agent"

    def __init__(self, llm: ChatModel, searcher: Searcher, query_tool: QueryTool, retrieval_mode: str) -> None:
        self.llm = llm
        self.searcher = searcher
        self.query_tool = query_tool
        self.retrieval_mode = retrieval_mode

    def fingerprint(self) -> str:
        return _digest(self.name, self.retrieval_mode, self.llm.name, READ_SYSTEM)

    async def run(self, qid: str, question: str) -> Response:
        recorder = _RecordingSearcher(self.searcher)
        agent = DataAgent(self.llm, recorder, self.query_tool)
        start = time.perf_counter()
        throttled = _throttled(self.llm)
        result = await agent.ask(question)
        waited = _throttled(self.llm) - throttled
        latency = round(_ms(start) - waited, 1)
        trace = result.trace
        errors = [s["detail"]["error"] for s in trace["steps"] if "error" in s.get("detail", {})]
        status = {"answered": "answered", "error": "error"}.get(result.status, "declined")
        values = [v for q in result.queries if q["ok"] for row in q["rows"] for v in row]
        return Response(
            self.name, qid, status, result.answer, [h.text for h in recorder.seen], values,
            trace["llm_calls"], trace["input_tokens"], trace["output_tokens"], latency, self.fingerprint(),
            errors[-1] if status == "error" and errors else None, round(waited, 1),
            detail={"agent_status": result.status, "queries": [q["sql"] for q in result.queries],
                    "results": [{"sql": q["sql"], "rows": q["rows"]} for q in result.queries if q["ok"]],
                    "query_errors": [q["error"] for q in result.queries if not q["ok"]],
                    "citations": [c["id"] for c in result.citations],
                    "unsupported_numbers": result.unsupported_numbers,
                    "steps": [s["node"] for s in trace["steps"]]},
        )


def _throttled(llm: ChatModel) -> float:
    return float(getattr(llm, "throttled_ms", 0.0))


def _ms(start: float) -> float:
    return round((time.perf_counter() - start) * 1000, 1)


def dumps(response: Response) -> str:
    return json.dumps(response.to_json(), ensure_ascii=False, default=str)
