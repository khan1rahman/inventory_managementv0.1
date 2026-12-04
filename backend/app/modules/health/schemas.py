"""Health check schemas."""
from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    database: str
    integrity_check: str
    counts: dict[str, int]
