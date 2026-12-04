"""HTTP router for Page 2 Inventory Master (materials add/read/modify only)."""
import sqlite3

from fastapi import APIRouter, Depends, Query, status

from backend.app.core.database import get_db
from backend.app.core.security import require_auth_when_enabled, require_permission
from backend.app.modules.materials import service
from backend.app.modules.materials.schemas import (
    CategorySummary,
    MaterialAlertsOut,
    MaterialCreate,
    MaterialOut,
    MaterialUpdate,
)

router = APIRouter(prefix="/materials", tags=["Materials"], dependencies=[Depends(require_auth_when_enabled)])


@router.get("", response_model=list[MaterialOut])
def list_materials(
    category: str | None = Query(default=None),
    subcategory: str | None = Query(default=None),
    search: str | None = Query(default=None),
    low_stock_only: bool = Query(default=False),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: sqlite3.Connection = Depends(get_db),
) -> list[MaterialOut]:
    return service.list_materials(
        db,
        category=category,
        subcategory=subcategory,
        search=search,
        low_stock_only=low_stock_only,
        limit=limit,
        offset=offset,
    )


@router.get("/categories", response_model=list[CategorySummary])
def list_categories(db: sqlite3.Connection = Depends(get_db)) -> list[CategorySummary]:
    return service.list_categories(db)


@router.get("/alerts", response_model=MaterialAlertsOut)
def get_material_alerts(
    limit: int = Query(default=100, ge=1, le=1000),
    db: sqlite3.Connection = Depends(get_db),
) -> MaterialAlertsOut:
    return service.get_alerts(db, limit=limit)


@router.get("/{item_id}", response_model=MaterialOut)
def get_material(item_id: int, db: sqlite3.Connection = Depends(get_db)) -> MaterialOut:
    return service.get_material(db, item_id)


@router.post(
    "",
    response_model=MaterialOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("materials:create"))],
)
def create_material(payload: MaterialCreate, db: sqlite3.Connection = Depends(get_db)) -> MaterialOut:
    return service.create_material(db, payload)


@router.patch(
    "/{item_id}",
    response_model=MaterialOut,
    dependencies=[Depends(require_permission("materials:update"))],
)
def update_material(
    item_id: int, payload: MaterialUpdate, db: sqlite3.Connection = Depends(get_db)
) -> MaterialOut:
    return service.update_material(db, item_id, payload)
