"""HTTP router for Page 1 Dashboard summary chips and global search."""
import sqlite3

from fastapi import APIRouter, Depends, Query

from backend.app.core.database import get_db
from backend.app.core.security import require_auth_when_enabled
from backend.app.modules.dashboard import service
from backend.app.modules.dashboard.schemas import DashboardSummaryOut, GlobalSearchOut

router = APIRouter(prefix="/dashboard", tags=["Dashboard"], dependencies=[Depends(require_auth_when_enabled)])


@router.get("/summary", response_model=DashboardSummaryOut)
def get_dashboard_summary(
    alerts_limit: int = Query(default=20, ge=1, le=200),
    db: sqlite3.Connection = Depends(get_db),
) -> DashboardSummaryOut:
    return service.get_summary(db, alerts_limit=alerts_limit)


@router.get("/search", response_model=GlobalSearchOut)
def search_inventory(
    q: str = Query(..., min_length=1, description="Search term for materials, products, or users/issuer_id"),
    limit: int = Query(default=20, ge=1, le=100),
    db: sqlite3.Connection = Depends(get_db),
) -> GlobalSearchOut:
    return service.global_search(db, query=q, limit=limit)
