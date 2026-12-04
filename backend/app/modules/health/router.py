"""Health check router."""
import sqlite3

from fastapi import APIRouter, Depends

from backend.app.core.database import get_db
from backend.app.modules.health.schemas import HealthResponse
from database.init_database import get_db_path

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check(db: sqlite3.Connection = Depends(get_db)) -> HealthResponse:
    integrity = db.execute("PRAGMA integrity_check").fetchone()[0]
    counts = {
        table: db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
        for table in ("materials", "transaction_table", "products", "bom_table", "users", "monthly_reports")
    }
    return HealthResponse(
        status="ok" if integrity == "ok" else "degraded",
        database=str(get_db_path()),
        integrity_check=integrity,
        counts=counts,
    )
