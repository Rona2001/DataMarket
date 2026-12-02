from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, field_validator

from app.models.dataset import DataFormat, DatasetStatus

# ── Create (form fields submitted alongside the file) ─────────────────────────

class DatasetCreate(BaseModel):
    title: str
    description: str
    price: float
    category: str | None = None
    tags: list[str] | None = []
    license_type: str | None = None
    data_origin: str | None = None
    contains_pii: bool = False
    gdpr_compliant: bool = False
    usage_restrictions: str | None = None
    update_frequency: str | None = None

    @field_validator("price")
    @classmethod
    def price_non_negative(cls, v):
        if v < 0:
            raise ValueError("Price cannot be negative")
        return round(v, 2)

    @field_validator("title")
    @classmethod
    def title_length(cls, v):
        if len(v.strip()) < 5:
            raise ValueError("Title must be at least 5 characters")
        return v.strip()


# ── Update ────────────────────────────────────────────────────────────────────

class DatasetUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    price: float | None = None
    category: str | None = None
    tags: list[str] | None = None
    license_type: str | None = None
    usage_restrictions: str | None = None
    update_frequency: str | None = None


# ── Responses ─────────────────────────────────────────────────────────────────

class DatasetPublic(BaseModel):
    """Safe to return to any user — no internal storage keys."""
    id: UUID
    seller_id: UUID
    title: str
    slug: str
    description: str
    tags: list[Any]
    category: str | None
    data_format: DataFormat
    num_rows: int | None
    num_columns: int | None
    file_size_bytes: int | None
    schema_info: Any | None
    update_frequency: str | None
    price: float
    is_free: bool
    license_type: str | None
    contains_pii: bool
    gdpr_compliant: bool
    usage_restrictions: str | None
    status: DatasetStatus
    quality_score: float | None
    pii_risk_level: str | None = None   # derived from PII scan — see Dataset.pii_risk_level
    view_count: int
    download_count: int
    average_rating: float | None
    sample_url: str | None = None   # public URL to CSV sample
    created_at: datetime
    published_at: datetime | None

    class Config:
        from_attributes = True


class DatasetDetail(DatasetPublic):
    """Extended response for the dataset detail page."""
    verification_report: Any | None
    checksum: str | None
    updated_at: datetime
    preview_url: str | None = None   # public URL to the JSON sample preview


class DatasetList(BaseModel):
    """Paginated list response."""
    items: list[DatasetPublic]
    total: int
    page: int
    page_size: int
    pages: int
