"""Business logic for materials (add, read, modify only)."""
import sqlite3

from backend.app.core.exceptions import NotFoundError
from backend.app.modules.materials import repository
from backend.app.modules.materials.schemas import (
    CategorySummary,
    MaterialAlertsOut,
    MaterialCreate,
    MaterialOut,
    MaterialUpdate,
)


def list_materials(
    db: sqlite3.Connection,
    category: str | None = None,
    subcategory: str | None = None,
    search: str | None = None,
    low_stock_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> list[MaterialOut]:
    rows = repository.list_materials(
        db,
        category=category,
        subcategory=subcategory,
        search=search,
        low_stock_only=low_stock_only,
        limit=limit,
        offset=offset,
    )
    return [MaterialOut(**dict(r)) for r in rows]


def list_categories(db: sqlite3.Connection) -> list[CategorySummary]:
    rows = repository.list_category_counts(db)
    grouped: dict[str, dict[str, object]] = {}
    for row in rows:
        cat = row["category"]
        entry = grouped.setdefault(cat, {"subcategories": [], "item_count": 0})
        if row["subcategory"] is not None:
            entry["subcategories"].append(row["subcategory"])  # type: ignore[union-attr]
        entry["item_count"] = int(entry["item_count"]) + int(row["cnt"])
    return [
        CategorySummary(
            category=cat,
            subcategories=data["subcategories"],  # type: ignore[arg-type]
            item_count=int(data["item_count"]),  # type: ignore[arg-type]
        )
        for cat, data in grouped.items()
    ]


def get_alerts(db: sqlite3.Connection, limit: int = 100) -> MaterialAlertsOut:
    total, low, zero = repository.get_alert_counts(db)
    items = list_materials(db, low_stock_only=True, limit=limit, offset=0)
    return MaterialAlertsOut(
        total_materials=total,
        low_stock_count=low,
        zero_stock_count=zero,
        low_stock_items=items,
    )


def get_material(db: sqlite3.Connection, item_id: int) -> MaterialOut:
    row = repository.get_by_id(db, item_id)
    if row is None:
        raise NotFoundError("Material not found")
    return MaterialOut(**dict(row))


def create_material(db: sqlite3.Connection, payload: MaterialCreate) -> MaterialOut:
    item_id = repository.insert_material(
        db,
        item_name=payload.item_name,
        item_description=payload.item_description,
        category=payload.category,
        subcategory=payload.subcategory,
        unit=payload.unit,
        minimum_stock=payload.minimum_stock,
        supplier=payload.supplier,
    )
    return get_material(db, item_id)


def update_material(db: sqlite3.Connection, item_id: int, payload: MaterialUpdate) -> MaterialOut:
    if repository.get_by_id(db, item_id) is None:
        raise NotFoundError("Material not found")
    updates = payload.model_dump(exclude_unset=True)
    if updates:
        repository.update_material(db, item_id, updates)
    return get_material(db, item_id)
