from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.models.purchase import PurchaseStatus


class PurchaseInitiate(BaseModel):
    dataset_id: str


class PurchasePublic(BaseModel):
    id: UUID
    buyer_id: UUID
    dataset_id: UUID
    amount: float
    platform_fee: float
    seller_payout: float
    status: PurchaseStatus
    rating: float | None
    review: str | None
    access_expires_at: datetime | None
    created_at: datetime
    completed_at: datetime | None

    class Config:
        from_attributes = True


class PaymentIntentResponse(BaseModel):
    """Returned to frontend so it can call stripe.confirmPayment()
    For free datasets, Stripe fields are None and signed_url is provided directly."""
    purchase_id: str
    client_secret: str | None = None     # None for free datasets
    amount_eur: float | None = None
    platform_fee_eur: float | None = None
    seller_payout_eur: float | None = None
    dataset_title: str
    is_free: bool | None = False
    signed_url: str | None = None        # provided immediately for free datasets
    expires_in_seconds: int | None = None


class DownloadResponse(BaseModel):
    """Time-limited signed URL for dataset download."""
    signed_url: str
    expires_in_seconds: int
    checksum: str | None      # buyer can verify file integrity
    dataset_title: str


class DisputeRequest(BaseModel):
    reason: str
