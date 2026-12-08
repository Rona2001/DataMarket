"""
Agent graph tests. The LLM is scripted (a queue of decisions); the query engine
is the real sandbox over a synthetic dataset. Model quality is the eval's job:
these tests pin the control flow, the budget and the grounding rules.
"""
from __future__ import annotations

import json
from typing import Any

import httpx
import pandas as pd
import pytest
from datrust_agent import grounding
from datrust_agent.graph import MAX_QUERIES, DataAgent
from datrust_agent.llm import LLMError, LLMReply, OpenAICompatibleChat
from datrust_agent.retrieval.store import Hit
from datrust_agent.tools import EngineQueryTool, QueryOutcome
from query_engine.engine import QueryEngine
from query_engine.policy import load_registry

CARD_TEXT = "Crash records: one row per accident. Coverage 2023. 45 rows. Columns: region, light, speed."
LIGHT_TEXT = "Crash records: column light (category)\nLighting: day or night."


class ScriptedLLM:
    name = "scripted"

    def __init__(self, decisions: list[dict[str, Any] | Exception]) -> None:
        self.decisions = list(decisions)
        self.prompts: list[str] = []

    async def json(self, system: str, user: str) -> LLMReply:
        self.prompts.append(user)
        decision = self.decisions.pop(0)
        if isinstance(decision, Exception):
            raise decision
        return LLMReply(decision, self.name, input_tokens=100, output_tokens=20, latency_ms=1.0)


class FakeSearcher:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str | None]] = []

    async def search(self, query: str, k: int, dataset_id: str | None = None) -> list[Hit]:
        self.calls.append((query, dataset_id))
        return [Hit("crashes#dataset", "crashes", "dataset", None, CARD_TEXT, 1.0),
                Hit("crashes#col:light", "crashes", "column", "light", LIGHT_TEXT, 0.9)]


@pytest.fixture(scope="module")
def engine(tmp_path_factory: pytest.TempPathFactory) -> QueryEngine:
    root = tmp_path_factory.mktemp("data")
    rows = [{"region": "A", "light": "day", "speed": 50.0} for _ in range(30)] + \
           [{"region": "B", "light": "night", "speed": 80.0} for _ in range(12)] + \
           [{"region": "C", "light": "night", "speed": 130.0} for _ in range(3)]
    (root / "parquet").mkdir()
    (root / "cards").mkdir()
    pd.DataFrame(rows).to_parquet(root / "parquet" / "crashes.parquet", index=False)
    (root / "cards" / "crashes.json").write_text(json.dumps({"id": "crashes", "columns": [{"name": c} for c in rows[0]]}))
    (root / "catalog.json").write_text(json.dumps({"datasets": [
        {"id": "crashes", "card": "cards/crashes.json", "parquet": "parquet/crashes.parquet"}]}))
    (root / "policies.yaml").write_text("limits: {min_group_size: 10}\n")
    return QueryEngine(load_registry(root, root / "policies.yaml"))


def agent(decisions: list[dict[str, Any] | Exception], engine: QueryEngine) -> tuple[DataAgent, ScriptedLLM, FakeSearcher]:
    llm, searcher = ScriptedLLM(decisions), FakeSearcher()
    return DataAgent(llm, searcher, EngineQueryTool(engine)), llm, searcher


# ── Paths through the graph ───────────────────────────────────────────────────

async def test_answers_from_documentation_without_querying(engine: QueryEngine) -> None:
    a, llm, _ = agent([{"action": "answer", "answer": "It has 45 rows covering 2023.", "citations": ["C1"]}], engine)
    result = await a.ask("How many rows and which year?")
    assert result.status == "answered" and result.citations[0]["chunk"] == "crashes#dataset"
    assert result.trace["queries"] == 0 and result.trace["llm_calls"] == 1
    assert "Crash records" in llm.prompts[0] and "crashes: region=public" in llm.prompts[0]
    assert "ANSWER LANGUAGE: English" in llm.prompts[0]  # live run: an English question got a French answer


async def test_queries_then_answers_with_the_result(engine: QueryEngine) -> None:
    a, llm, _ = agent([
        {"action": "query", "sql": "SELECT light, count(*) AS n FROM crashes GROUP BY light"},
        {"action": "answer", "answer": "30 day-time and 15 night-time accidents.", "citations": ["Q1"]},
    ], engine)
    result = await a.ask("Day versus night accidents?")
    assert result.status == "answered"
    assert result.citations == [{"id": "Q1", "type": "query", "sql": result.queries[0]["sql"], "dataset": "crashes"}]
    assert result.datasets == ["crashes"]  # a query-only answer still names its dataset
    assert '"rows": [["day", 30], ["night", 15]]' in llm.prompts[1]
    assert result.trace["input_tokens"] == 200 and result.trace["output_tokens"] == 40


async def test_refused_sql_is_shown_to_the_model_which_fixes_it(engine: QueryEngine) -> None:
    a, llm, _ = agent([
        {"action": "query", "sql": "SELECT region, speed FROM crashes"},  # raw rows: refused before purchase
        {"action": "query", "sql": "SELECT region, avg(speed) AS s FROM crashes GROUP BY region"},
        {"action": "answer", "answer": "Region A averages 50.0 km/h.", "citations": ["Q2"]},
    ], engine)
    result = await a.ask("Average speed by region?")
    assert "REFUSED raw_rows_before_purchase" in llm.prompts[1]
    assert result.status == "answered" and [q["ok"] for q in result.queries] == [False, True]


async def test_small_groups_never_reach_the_model(engine: QueryEngine) -> None:
    a, llm, _ = agent([
        {"action": "query", "sql": "SELECT region, count(*) AS n FROM crashes GROUP BY region"},
        {"action": "answer", "answer": "A has 30 and B has 12.", "citations": ["Q1"]},
    ], engine)
    await a.ask("Accidents per region?")
    assert '["C",' not in llm.prompts[1] and "1 small groups suppressed" in llm.prompts[1]


async def test_ungrounded_number_gets_one_retry(engine: QueryEngine) -> None:
    a, llm, _ = agent([
        {"action": "answer", "answer": "There were 1,234 accidents.", "citations": ["C1"]},
        {"action": "answer", "answer": "The card lists 45 rows.", "citations": ["C1"]},
    ], engine)
    result = await a.ask("How many accidents?")
    assert "numbers that appear in no source: 1,234" in llm.prompts[1]
    assert result.status == "answered" and result.answer == "The card lists 45 rows."


async def test_repeatedly_ungrounded_answer_is_withheld(engine: QueryEngine) -> None:
    a, _, _ = agent([
        {"action": "answer", "answer": "Night crashes are 33.3% of the total.", "citations": ["C1"]},
        {"action": "answer", "answer": "Still 33.3%.", "citations": ["C1"]},
    ], engine)
    result = await a.ask("Combien d'accidents la nuit ?")
    assert result.status == "ungrounded" and result.unsupported_numbers == ["33.3"]
    assert result.answer.startswith("Je n'ai pas pu vérifier")  # abstains in the question's language


async def test_cannot_answer_is_passed_through(engine: QueryEngine) -> None:
    a, _, _ = agent([{"action": "cannot_answer", "answer": "The data has no weather column."}], engine)
    result = await a.ask("Accidents in the rain?")
    assert result.status == "cannot_answer" and "weather" in result.answer


async def test_query_budget_is_enforced(engine: QueryEngine) -> None:
    looping = {"action": "query", "sql": "SELECT count(*) FROM crashes"}
    a, _, _ = agent([looping] * (MAX_QUERIES + 1), engine)
    result = await a.ask("Loop forever")
    assert result.status == "budget_exhausted" and len(result.queries) == MAX_QUERIES


async def test_model_can_search_again_with_new_words(engine: QueryEngine) -> None:
    a, _, searcher = agent([
        {"action": "search", "search_query": "lighting conditions"},
        {"action": "answer", "answer": "The light column says day or night.", "citations": ["C2"]},
    ], engine)
    result = await a.ask("Is it dark?", dataset_id="crashes")
    assert searcher.calls == [("Is it dark?", "crashes"), ("lighting conditions", "crashes")]
    assert result.citations[0]["chunk"] == "crashes#col:light"


async def test_provider_failure_and_invalid_action(engine: QueryEngine) -> None:
    failing, _, _ = agent([LLMError("429 from provider")], engine)
    assert (await failing.ask("x")).status == "error"
    confused, _, _ = agent([{"action": "dance"}], engine)
    assert (await confused.ask("x")).status == "cannot_answer"


async def test_citations_to_unknown_or_failed_sources_are_dropped(engine: QueryEngine) -> None:
    a, _, _ = agent([
        {"action": "query", "sql": "SELECT region FROM crashes"},  # refused
        {"action": "answer", "answer": "It covers 2023.", "citations": ["C1", "Q1", "C99"]},
    ], engine)
    result = await a.ask("Coverage?")
    assert [c["id"] for c in result.citations] == ["C1"]


# ── Grounding rules ───────────────────────────────────────────────────────────

@pytest.mark.parametrize(("answer", "sources", "values", "grounded"), [
    ("Rate: 11.4%", [], [11.4333], True),               # rounding to the answer's precision
    ("Taux : 11,4 %", [], [11.4333], True),              # French decimal comma
    ("4,611 accidents", [], [4611], True),               # English thousands
    ("4 611 accidents", [], [4611], True),               # French thousands (space)
    ("36 117 accidents", [], [36117], True),
    ("About 4,700 accidents", [], [4611], False),        # rounded beyond tolerance
    ("Night is 33.3% of all", [], [15, 45], False),      # arithmetic done in the head
    ("Top 3 regions", [], [], True),                     # small integers ignored
    ("Coverage 2015 to 2024", ["time 2015-01 to 2024-12"], [], True),
    # Live-run regression: a total summed in the head, read as French 13.734, matched "14" in a card.
    ("Total 13,734 night accidents", ["lum: 14 categories"], [2831, 10636, 561], False),
    ("Total 13,734 night accidents", [], [13734], True),
    ("Taux 13,7 %", ["14 regions"], [], False),          # a decimal must match to its own precision
    ("Total 14 ? ? accidents", ["14 regions"], [], False),  # live run: digits masked to dodge the check
    ("Is 2023 covered? Yes.", ["2023"], [], True),           # a question mark after a number is fine
    ("Couvre-t-il 2023 ? Oui.", ["2023"], [], True),         # French spaces it
])
def test_grounding(answer: str, sources: list[str], values: list[Any], grounded: bool) -> None:
    assert grounding.check(answer, "question?", sources, values).grounded is grounded


def test_numbers_from_the_question_are_allowed() -> None:
    assert grounding.check("Yes, 2022 had the peak.", "What happened in 2022?", [], []).grounded


# ── LLM client ────────────────────────────────────────────────────────────────

def _chat(responses: list[httpx.Response], seen: list[dict[str, Any]]) -> OpenAICompatibleChat:
    queue = list(responses)

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(json.loads(request.content))
        return queue.pop(0)

    return OpenAICompatibleChat("groq", "m", client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))


def _ok(content: str) -> httpx.Response:
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}],
                                     "usage": {"prompt_tokens": 7, "completion_tokens": 3}})


async def test_llm_resamples_when_json_mode_breaks(monkeypatch: pytest.MonkeyPatch) -> None:
    # Seen live: Groq answers 400 json_validate_failed now and then.
    monkeypatch.setenv("GROQ_API_KEY", "test")
    seen: list[dict[str, Any]] = []
    broken = httpx.Response(400, text='{"error":{"code":"json_validate_failed"}}')
    reply = await _chat([broken, _ok("not json"), _ok('{"action": "answer"}')], seen).json("s", "u")
    assert reply.data == {"action": "answer"} and reply.input_tokens == 7
    assert [p["temperature"] for p in seen] == [0, 0.3, 0.3]


async def test_llm_gives_up_after_resamples_and_the_plain_text_try(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GROQ_API_KEY", "test")
    broken = httpx.Response(400, text='{"error":{"code":"json_validate_failed"}}')
    with pytest.raises(LLMError, match="400"):
        await _chat([broken] * 4, []).json("s", "u")


async def test_llm_waits_out_the_minute_window_and_keeps_it_out_of_latency(monkeypatch: pytest.MonkeyPatch) -> None:
    # Seen in the first eval run: 1+2+4+8 s of backoff gave up before an 8K tokens/minute window reopened.
    monkeypatch.setenv("GROQ_API_KEY", "test")
    slept: list[float] = []

    async def fake_sleep(seconds: float) -> None:
        slept.append(seconds)

    monkeypatch.setattr("datrust_agent.llm.asyncio.sleep", fake_sleep)
    tpm = httpx.Response(429, text="Rate limit reached on tokens per minute (TPM). Please try again in 41.5s.")
    chat = _chat([tpm, _ok('{"action": "answer"}')], [])
    reply = await chat.json("s", "u")
    assert slept == [42.0] and chat.throttled_ms == 42000.0
    assert reply.latency_ms < 1000  # the wait is not counted as latency


async def test_llm_fails_at_once_on_a_daily_quota(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GROQ_API_KEY", "test")
    tpd = httpx.Response(429, text="Rate limit reached on tokens per day (TPD): Limit 200000. Try again in 2h.")
    with pytest.raises(LLMError, match="429"):
        await _chat([tpd], []).json("s", "u")


async def test_llm_drops_json_mode_as_a_last_resort(monkeypatch: pytest.MonkeyPatch) -> None:
    # Seen in the eval dev run: one prompt failed Groq's JSON mode on every resample.
    monkeypatch.setenv("GROQ_API_KEY", "test")
    seen: list[dict[str, Any]] = []
    broken = httpx.Response(400, text='{"error":{"code":"json_validate_failed"}}')
    reply = await _chat([broken, broken, broken, _ok('Here it is: {"action": "answer"} done')], seen).json("s", "u")
    assert reply.data == {"action": "answer"}
    assert ["response_format" in p for p in seen] == [True, True, True, False]


class _ManyRows:
    """A query tool returning more rows than the model is shown, or none."""

    def __init__(self, rows: int) -> None:
        self.rows = rows

    def schema(self, dataset_ids: list[str]) -> dict[str, dict[str, str]]:
        return {"crashes": {"region": "public"}}

    async def run(self, sql: str) -> QueryOutcome:
        return QueryOutcome(True, sql, ["region", "n"], [[f"r{i}", 100 - i] for i in range(self.rows)],
                            dataset="crashes")


@pytest.mark.parametrize(("rows", "note"), [
    (45, "showing 20 of 45 rows"),        # eval dev run v1: the top country was row 21+, unseen
    (0, "no row returned"),               # eval dev run v1: a label filter matched nothing
])
async def test_the_model_is_told_when_a_result_is_cut_or_empty(rows: int, note: str) -> None:
    llm = ScriptedLLM([{"action": "query", "sql": "SELECT region, count(*) AS n FROM crashes GROUP BY region"},
                       {"action": "cannot_answer", "answer": "No."}])
    await DataAgent(llm, FakeSearcher(), _ManyRows(rows)).ask("Top region?")
    assert note in llm.prompts[1]
