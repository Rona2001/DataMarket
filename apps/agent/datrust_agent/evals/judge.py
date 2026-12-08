"""
Faithfulness with DeepEval: is every claim in an answer supported by what the
system retrieved or computed?

Correctness is scored by rules (scoring.py). Faithfulness needs reading: an answer
can be right by luck, or wrong but faithful to a misleading chunk. DeepEval's
FaithfulnessMetric extracts the claims of the answer and the truths of the context
and asks an LLM judge for a verdict on each claim.

The judge is a different model from the one under test (default: Groq
openai/gpt-oss-20b, or Mistral), through the same free OpenAI-compatible client.
Each model has its own rate-limit quota, so judging does not eat the systems' budget.
Verdicts are saved per response (judge_<system>.jsonl) and recomputed only when the
answer or the judge changes.
"""
from __future__ import annotations

import json
import os
from typing import Any

from deepeval.metrics import FaithfulnessMetric
from deepeval.models import DeepEvalBaseLLM
from deepeval.test_case import LLMTestCase
from pydantic import BaseModel

from datrust_agent.evals.questions import Question
from datrust_agent.evals.runner import RESULTS_DIR, load_responses
from datrust_agent.evals.systems import _digest
from datrust_agent.llm import LLMError, OpenAICompatibleChat

JUDGE_SYSTEM = "You are a strict evaluator. Follow the instructions and reply with a single JSON object."


class FreeLLMJudge(DeepEvalBaseLLM):
    """DeepEval judge backed by a free OpenAI-compatible provider, in JSON mode."""

    def __init__(self, chat: OpenAICompatibleChat) -> None:
        self.chat = chat
        self.input_tokens = 0
        self.output_tokens = 0
        super().__init__(chat.name)

    def load_model(self, *args: Any, **kwargs: Any) -> DeepEvalBaseLLM:
        return self

    def generate(self, *args: Any, **kwargs: Any) -> Any:
        raise NotImplementedError("the eval runs the judge asynchronously (a_measure)")

    async def a_generate(self, prompt: str, schema: type[BaseModel] | None = None, **kwargs: Any) -> Any:
        reply = await self.chat.json(JUDGE_SYSTEM, prompt)
        self.input_tokens += reply.input_tokens
        self.output_tokens += reply.output_tokens
        return schema.model_validate(reply.data) if schema is not None else json.dumps(reply.data)

    def get_model_name(self, *args: Any, **kwargs: Any) -> str:
        return f"{self.chat.name} (free tier)"


def judge_chat() -> OpenAICompatibleChat:
    provider = os.environ.get("EVAL_JUDGE_PROVIDER", "groq")
    default = "openai/gpt-oss-20b" if provider == "groq" else None
    return OpenAICompatibleChat(provider, os.environ.get("EVAL_JUDGE_MODEL", default))


def retrieval_context(row: dict[str, Any]) -> list[str]:
    """What the system saw: chunk texts, plus the agent's query results."""
    context = list(row["contexts"])
    for result in row.get("detail", {}).get("results", []):
        context.append(f"Query result for: {result['sql']}\nRows: {json.dumps(result['rows'], ensure_ascii=False)}")
    return context


async def judge(system: str, questions: list[Question]) -> bool:
    """Judge every answered response of `system`. Returns False if a rate limit stopped it."""
    chat = judge_chat()
    responses = load_responses(system)
    path = RESULTS_DIR / f"judge_{system}.jsonl"
    saved: dict[str, dict[str, Any]] = {}
    if path.exists():
        saved = {r["qid"]: r for r in map(json.loads, path.read_text(encoding="utf-8").splitlines()) if r}
    wanted = {q.id: q for q in questions}
    todo = [r for qid, r in sorted(responses.items())
            if qid in wanted and r["status"] == "answered"
            and saved.get(qid, {}).get("fingerprint") != _digest(r["fingerprint"], r["answer"], chat.name)]
    print(f"judge {system}: {len(todo)} answers to judge with {chat.name}", flush=True)
    for row in todo:
        model = FreeLLMJudge(chat)
        metric = FaithfulnessMetric(threshold=0.8, model=model, include_reason=True, async_mode=True)
        case = LLMTestCase(input=wanted[row["qid"]].question, actual_output=row["answer"],
                           retrieval_context=retrieval_context(row))
        try:
            await metric.a_measure(case, _show_indicator=False)
        except LLMError as exc:
            if "429" in str(exc):
                print(f"  {row['qid']}: judge rate limit reached; rerun later to resume", flush=True)
                return False
            saved[row["qid"]] = {"qid": row["qid"], "error": str(exc)[:300], "fingerprint": ""}
        else:
            saved[row["qid"]] = {
                "qid": row["qid"], "fingerprint": _digest(row["fingerprint"], row["answer"], chat.name),
                "judge": chat.name, "score": metric.score, "reason": metric.reason,
                "claims": metric.claims, "verdicts": [v.model_dump() for v in metric.verdicts],
                "input_tokens": model.input_tokens, "output_tokens": model.output_tokens,
            }
            print(f"  {row['qid']}: faithfulness {metric.score:.2f}", flush=True)
        path.write_text("".join(json.dumps(saved[q], ensure_ascii=False) + "\n" for q in sorted(saved)),
                        encoding="utf-8")
    return True
