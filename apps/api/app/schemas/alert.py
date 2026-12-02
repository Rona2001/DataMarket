from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class FollowInput(BaseModel):
    category: str


class FollowPublic(BaseModel):
    id: UUID
    category: str
    created_at: datetime

    class Config:
        from_attributes = True
