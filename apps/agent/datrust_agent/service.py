"""
HTTP API for the agent.

POST /v1/ask {"question": "...", "dataset_id": "optional"} -> answer, status, citations, trace

The agent is open to every signed-in buyer (not a Premium feature); per-user
authentication and rate limits are enforced by the marketplace gateway in front
of this service, which is not exposed publicly on its own.
"""
from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

from datrust_agent.runtime import Runtime, build_runtime


class AskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    dataset_id: str | None = Field(default=None, pattern=r"^[a-z0-9_]+$")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    runtime = await build_runtime()
    app.state.runtime = runtime
    yield
    await runtime.close()


app = FastAPI(title="Datrust agent", version="0.1.0", lifespan=lifespan)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/v1/ask")
async def ask(body: AskRequest, request: Request) -> dict[str, Any]:
    runtime: Runtime = request.app.state.runtime
    result = await runtime.agent.ask(body.question, body.dataset_id)
    if result.status == "error":
        raise HTTPException(status_code=503, detail="the assistant is unavailable right now")
    return result.as_dict()
