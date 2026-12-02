from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, field_validator


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatTurn] = []
    # The dataset page the user is on, if any (sent by the frontend, never typed).
    dataset_id: UUID | None = None

    @field_validator("message")
    @classmethod
    def non_empty(cls, v):
        v = (v or "").strip()
        if not v:
            raise ValueError("Message cannot be empty")
        return v[:2000]


class ChatDatasetCard(BaseModel):
    id: str
    title: str
    category: str | None = None
    data_format: str | None = None
    num_rows: int | None = None
    price: float = 0.0
    is_free: bool = False
    quality_score: float | None = None


class ChatContextDataset(BaseModel):
    id: str
    title: str


class ChatResponse(BaseModel):
    answer: str
    disclaimer: str
    datasets: list[ChatDatasetCard] = []          # datasets Datia recommended in this answer
    context_dataset: ChatContextDataset | None = None
    premium_required: bool = False                # column-level detail was withheld (free plan)


class ChatHistory(BaseModel):
    history: list[ChatTurn] = []


class RequestDraft(BaseModel):
    """A request-board survey pre-filled from a conversation; empty fields are left to the user."""
    domain: str | None = None
    data_types: list[str] = []
    volume: str | None = None
    intended_use: str | None = None
    rgpd_constraint: str | None = None
    budget_range: str | None = None
    free_text: str | None = None


class DatasetQuestion(BaseModel):
    question: str
    answered: bool
    created_at: datetime


class DatasetQuestions(BaseModel):
    dataset_id: str
    total: int
    unanswered_total: int
    questions: list[DatasetQuestion] = []
