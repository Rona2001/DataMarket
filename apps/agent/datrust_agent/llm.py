"""
Async chat client for OpenAI-compatible providers (Groq, Mistral), in JSON mode.

Every call returns its token usage and latency, so the trace can report cost
and p95 per question. Free tiers rate-limit hard: 429s are retried with
exponential backoff, honouring Retry-After. Output that breaks JSON mode
(Groq answers 400 json_validate_failed) is sampled again, at most twice.
"""
from __future__ import annotations

import asyncio
import json
import os
import time
from dataclasses import dataclass
from typing import Any, Protocol

import httpx

PROVIDERS = {
    "groq": ("https://api.groq.com/openai/v1", "GROQ_API_KEY", "openai/gpt-oss-120b"),
    "mistral": ("https://api.mistral.ai/v1", "MISTRAL_API_KEY", "mistral-small-latest"),
}


class LLMError(RuntimeError):
    """The provider call failed or returned unusable output."""


@dataclass(frozen=True)
class LLMReply:
    data: dict[str, Any]
    model: str
    input_tokens: int
    output_tokens: int
    latency_ms: float


class ChatModel(Protocol):
    name: str

    async def json(self, system: str, user: str) -> LLMReply: ...


class OpenAICompatibleChat:
    JSON_RETRIES = 2  # extra samples when the model's output breaks JSON mode

    def __init__(self, provider: str | None = None, model: str | None = None, *, max_retries: int = 4,
                 client: httpx.AsyncClient | None = None) -> None:
        provider = provider or os.environ.get("AGENT_LLM_PROVIDER", "groq")
        if provider not in PROVIDERS:
            raise LLMError(f"unknown provider '{provider}' (expected one of {sorted(PROVIDERS)})")
        base_url, key_var, default_model = PROVIDERS[provider]
        api_key = os.environ.get(key_var)
        if not api_key:
            raise LLMError(f"{key_var} is not set")
        self.name = model or os.environ.get("AGENT_LLM_MODEL", default_model)
        self._url = f"{base_url}/chat/completions"
        self._headers = {"Authorization": f"Bearer {api_key}"}
        self._max_retries = max_retries
        self._client = client or httpx.AsyncClient(timeout=60)

    async def json(self, system: str, user: str) -> LLMReply:
        payload: dict[str, Any] = {
            "model": self.name,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "temperature": 0,
            "response_format": {"type": "json_object"},
        }
        if self.name.startswith("openai/gpt-oss"):
            payload["reasoning_effort"] = "low"  # its reasoning tokens count against the budget
        start = time.perf_counter()
        bad_json = 0
        for attempt in range(self._max_retries + 1):
            response = await self._client.post(self._url, json=payload, headers=self._headers)
            if response.status_code == 429 and attempt < self._max_retries:
                wait = float(response.headers.get("retry-after") or 2 ** attempt)
                await asyncio.sleep(min(wait, 30))
                continue
            if response.status_code == 400 and "json_validate_failed" in response.text and bad_json < self.JSON_RETRIES:
                bad_json += 1  # Groq rejects a generation that broke JSON mode: sample again, less greedily
                payload["temperature"] = 0.3
                continue
            if response.status_code >= 400:
                raise LLMError(f"{response.status_code} from {self.name}: {response.text[:300]}")
            body = response.json()
            content = body["choices"][0]["message"].get("content") or ""
            try:
                data = json.loads(content)
            except ValueError as exc:
                if bad_json < self.JSON_RETRIES:
                    bad_json += 1
                    payload["temperature"] = 0.3
                    continue
                raise LLMError(f"{self.name} returned invalid JSON: {content[:200]}") from exc
            break
        else:
            raise LLMError(f"{self.name}: retries exhausted")
        if not isinstance(data, dict):
            raise LLMError(f"{self.name} returned JSON that is not an object")
        usage = body.get("usage") or {}
        return LLMReply(data, self.name, int(usage.get("prompt_tokens", 0)), int(usage.get("completion_tokens", 0)),
                        round((time.perf_counter() - start) * 1000, 1))

    async def aclose(self) -> None:
        await self._client.aclose()
