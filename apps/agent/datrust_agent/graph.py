"""
The search/read agent, as a LangGraph state machine.

    search ──► read ──► query ──► read ... ──► ground ──► finalize
                 │  └─► search (once, with new words)        │
                 └─► finalize (cannot_answer, budget, error) ◄┘ (retry read once if ungrounded)

  search    hybrid retrieval: finds dataset and column chunks (documentation only)
  read      the LLM reasons over the chunks and results, and chooses the next action
  query     the sandboxed engine (preview mode: aggregates, groups of at least k rows)
  ground    every number in the answer must appear in a source the agent saw;
            if not, the model gets one retry, then the agent abstains

Separating search from read keeps each step small and measurable, and bounds
cost: the budget caps LLM calls, queries and searches per question.
"""
from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from typing import Any, Literal, TypedDict

from langgraph.graph import END, StateGraph

from datrust_agent import grounding
from datrust_agent.llm import ChatModel, LLMError
from datrust_agent.prompts import READ_SYSTEM
from datrust_agent.retrieval.store import Hit
from datrust_agent.tools import QueryOutcome, QueryTool, Searcher
from datrust_agent.trace import Step, Trace

Status = Literal["answered", "cannot_answer", "ungrounded", "budget_exhausted", "error"]
ACTIONS = {"query", "search", "answer", "cannot_answer"}
MAX_LLM_CALLS = 6
MAX_QUERIES = 3
MAX_SEARCHES = 2
GROUNDING_RETRIES = 1
CHUNKS_PER_SEARCH = 8
ROWS_SHOWN = 20


class AgentState(TypedDict, total=False):
    question: str
    dataset_id: str | None
    trace: Trace
    search_queries: list[str]
    chunks: list[Hit]
    queries: list[QueryOutcome]
    decision: dict[str, Any]
    feedback: list[str]
    llm_calls: int
    grounding_retries: int
    answer: str
    citations: list[str]
    status: Status
    unsupported_numbers: list[str]


@dataclass
class AgentResult:
    question: str
    status: Status
    answer: str
    citations: list[dict[str, Any]]
    datasets: list[str]
    unsupported_numbers: list[str]
    trace: dict[str, Any]
    queries: list[dict[str, Any]] = field(default_factory=list)

    def as_dict(self) -> dict[str, Any]:
        return vars(self)


def is_french(text: str) -> bool:
    return bool(re.search(r"[éèêàùç]|\b(les|des|est|quel|quelle|combien|pour|dans)\b", text.lower()))


ABSTAIN = {
    "en": "I could not verify this answer against the data, so I will not state it.",
    "fr": "Je n'ai pas pu vérifier cette réponse dans les données, je préfère ne pas l'affirmer.",
}


class DataAgent:
    def __init__(self, llm: ChatModel, searcher: Searcher, query_tool: QueryTool) -> None:
        self.llm = llm
        self.searcher = searcher
        self.query_tool = query_tool
        self.graph = self._build()

    # ── Public API ────────────────────────────────────────────────────────────

    async def ask(self, question: str, dataset_id: str | None = None) -> AgentResult:
        state: AgentState = {
            "question": question, "dataset_id": dataset_id, "trace": Trace(), "search_queries": [],
            "chunks": [], "queries": [], "feedback": [], "llm_calls": 0, "grounding_retries": 0,
        }
        final: AgentState = await self.graph.ainvoke(state, {"recursion_limit": 40})
        return self._result(final)

    # ── Graph ─────────────────────────────────────────────────────────────────

    def _build(self) -> Any:
        graph = StateGraph(AgentState)
        graph.add_node("search", self._search)
        graph.add_node("read", self._read)
        graph.add_node("query", self._query)
        graph.add_node("ground", self._ground)
        graph.add_node("finalize", self._finalize)
        graph.set_entry_point("search")
        graph.add_edge("search", "read")
        graph.add_conditional_edges("read", self._after_read, ["query", "search", "ground", "finalize"])
        graph.add_edge("query", "read")
        graph.add_conditional_edges("ground", self._after_ground, ["read", "finalize"])
        graph.add_edge("finalize", END)
        return graph.compile()

    async def _search(self, state: AgentState) -> AgentState:
        start = time.perf_counter()
        decision = state.get("decision") or {}
        # First search: the question itself. Later: the model's reworded query.
        query = str(decision["search_query"]) if decision.get("action") == "search" else state["question"]
        hits = await self.searcher.search(query, CHUNKS_PER_SEARCH, state.get("dataset_id"))
        known = {h.chunk_id for h in state["chunks"]}
        chunks = state["chunks"] + [h for h in hits if h.chunk_id not in known]
        state["trace"].add(Step("search", _ms(start), detail={"query": query, "new_chunks": len(chunks) - len(known)}))
        return {"chunks": chunks, "search_queries": state["search_queries"] + [query]}

    async def _read(self, state: AgentState) -> AgentState:
        start = time.perf_counter()
        try:
            reply = await self.llm.json(READ_SYSTEM, self._prompt(state))
        except LLMError as exc:
            state["trace"].add(Step("read", _ms(start), detail={"error": str(exc)}))
            return {"status": "error", "answer": "The assistant is unavailable right now.", "llm_calls": state["llm_calls"] + 1}
        decision = reply.data
        if decision.get("action") not in ACTIONS:
            decision = {"action": "cannot_answer", "answer": "", "reason": f"invalid action {decision.get('action')!r}"}
        state["trace"].add(Step("read", reply.latency_ms, reply.input_tokens, reply.output_tokens,
                                {"action": decision["action"], "reason": decision.get("reason")}))
        return {"decision": decision, "llm_calls": state["llm_calls"] + 1, "feedback": []}

    def _after_read(self, state: AgentState) -> str:
        if state.get("status") == "error":
            return "finalize"
        decision = state["decision"]
        action = decision["action"]
        over_budget = state["llm_calls"] >= MAX_LLM_CALLS
        if action == "query" and decision.get("sql") and len(state["queries"]) < MAX_QUERIES and not over_budget:
            return "query"
        if action == "search" and decision.get("search_query") and len(state["search_queries"]) < MAX_SEARCHES \
                and not over_budget:
            return "search"
        if action == "answer" and decision.get("answer"):
            return "ground"
        return "finalize"

    async def _query(self, state: AgentState) -> AgentState:
        start = time.perf_counter()
        outcome = await self.query_tool.run(str(state["decision"]["sql"]))
        state["trace"].add(Step("query", _ms(start), detail={
            "sql": outcome.sql, "ok": outcome.ok, "error": outcome.error_code, "rows": len(outcome.rows),
            "suppressed_groups": outcome.suppressed_groups}))
        return {"queries": state["queries"] + [outcome]}

    async def _ground(self, state: AgentState) -> AgentState:
        start = time.perf_counter()
        answer = str(state["decision"]["answer"])
        report = grounding.check(
            answer, state["question"],
            [h.text for h in state["chunks"]],
            [v for q in state["queries"] if q.ok for row in q.rows for v in row],
        )
        state["trace"].add(Step("ground", _ms(start), detail={"grounded": report.grounded,
                                                              "unsupported": report.unsupported}))
        if report.grounded:
            return {"answer": answer, "citations": list(state["decision"].get("citations") or []),
                    "status": "answered", "unsupported_numbers": []}
        feedback = (f"Your answer contained numbers that appear in no source: {', '.join(report.unsupported)}. "
                    "Do not compute in your head. If the buyer needs that number (a total, a share, a difference), "
                    "run a query that returns it, e.g. SUM or COUNT without GROUP BY; otherwise drop the claim. "
                    "Never replace digits with placeholders.")
        return {"unsupported_numbers": report.unsupported, "feedback": [feedback],
                "grounding_retries": state["grounding_retries"] + 1, "status": "ungrounded"}

    def _after_ground(self, state: AgentState) -> str:
        if state.get("status") == "ungrounded" and state["grounding_retries"] <= GROUNDING_RETRIES \
                and state["llm_calls"] < MAX_LLM_CALLS:
            return "read"
        return "finalize"

    async def _finalize(self, state: AgentState) -> AgentState:
        status = state.get("status")
        lang = "fr" if is_french(state["question"]) else "en"
        if status in ("answered", "error"):
            return {}
        if status == "ungrounded":
            return {"answer": ABSTAIN[lang], "citations": []}
        decision = state.get("decision") or {}
        if decision.get("action") == "cannot_answer":
            return {"status": "cannot_answer", "answer": str(decision.get("answer") or ""),
                    "citations": list(decision.get("citations") or [])}
        return {"status": "budget_exhausted", "answer": ABSTAIN[lang], "citations": []}

    # ── Prompt and result ─────────────────────────────────────────────────────

    def _prompt(self, state: AgentState) -> str:
        parts = [f"QUESTION: {state['question']}",
                 f"ANSWER LANGUAGE: {'French' if is_french(state['question']) else 'English'}"]
        if state.get("dataset_id"):
            parts.append(f"The buyer is on the page of dataset '{state['dataset_id']}'.")
        parts.append("CONTEXT:")
        parts += [f"[C{i}] ({h.chunk_id})\n{h.text}" for i, h in enumerate(state["chunks"], start=1)]
        datasets = list(dict.fromkeys([h.dataset_id for h in state["chunks"]]))
        parts.append("SCHEMA (table: column=access):")
        for table, columns in self.query_tool.schema(datasets).items():
            parts.append(f"{table}: " + ", ".join(f"{c}={a}" for c, a in columns.items()))
        if state["queries"]:
            parts.append("RESULTS:")
            for i, q in enumerate(state["queries"], start=1):
                if q.ok:
                    body = json.dumps({"columns": q.columns, "rows": q.rows[:ROWS_SHOWN]}, ensure_ascii=False,
                                      default=str)
                    notes = []
                    if len(q.rows) > ROWS_SHOWN:  # eval dev run v1: the top item sat past row 20, unseen
                        notes.append(f"showing {ROWS_SHOWN} of {len(q.rows)} rows; use ORDER BY and LIMIT "
                                     "to see the rows you need")
                    if q.suppressed_groups:
                        notes.append(f"{q.suppressed_groups} small groups suppressed")
                    if not q.rows:
                        notes.append("no row returned: either nothing matched the filter (check the coded "
                                     "values) or the only group had fewer than 10 rows")
                    extra = f" ({'; '.join(notes)})" if notes else ""
                    parts.append(f"[Q{i}] {q.sql}{extra}\n{body}")
                else:
                    parts.append(f"[Q{i}] REFUSED {q.error_code}: {q.message}\nSQL was: {q.sql}")
        left = MAX_QUERIES - len(state["queries"])
        parts.append(f"BUDGET: {left} queries left, {MAX_LLM_CALLS - state['llm_calls'] - 1} decisions left.")
        parts += [f"FEEDBACK: {f}" for f in state.get("feedback", [])]
        return "\n\n".join(parts)

    def _result(self, final: AgentState) -> AgentResult:
        labels = {f"C{i}": h for i, h in enumerate(final["chunks"], start=1)}
        queries = {f"Q{i}": q for i, q in enumerate(final["queries"], start=1)}
        citations: list[dict[str, Any]] = []
        for label in final.get("citations", []):
            if label in labels:
                h = labels[label]
                citations.append({"id": label, "type": "chunk", "chunk": h.chunk_id, "dataset": h.dataset_id})
            elif label in queries and queries[label].ok:
                citations.append({"id": label, "type": "query", "sql": queries[label].sql,
                                  "dataset": queries[label].dataset})
        # An answer can rest on a query alone; its dataset is a source like a cited chunk's.
        used = [c["dataset"] for c in citations if c.get("dataset")]
        return AgentResult(
            question=final["question"], status=final.get("status", "error"), answer=final.get("answer", ""),
            citations=citations, datasets=list(dict.fromkeys(used)),
            unsupported_numbers=final.get("unsupported_numbers", []), trace=final["trace"].summary(),
            queries=[{"sql": q.sql, "ok": q.ok, "error": q.error_code, "rows": q.rows[:ROWS_SHOWN]}
                     for q in final["queries"]],
        )


def _ms(start: float) -> float:
    return round((time.perf_counter() - start) * 1000, 1)
