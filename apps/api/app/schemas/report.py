from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.models.quality_report import ReportStatus


class QualityReportPublic(BaseModel):
    """Shareable, read-only report view — no email or IP exposed."""
    token: str
    status: ReportStatus
    filename: str | None
    data_format: str | None
    file_size_bytes: int | None
    checksum: str | None
    quality_score: float | None
    pii_risk_level: str | None
    report: Any | None
    created_at: datetime

    class Config:
        from_attributes = True


class QualityReportCreated(QualityReportPublic):
    """Returned to the uploader — adds the shareable URL."""
    share_url: str
