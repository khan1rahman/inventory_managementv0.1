"""SQLite repository for materials table."""
import sqlite3

_MAT_COLS = (
    "item_id, item_name, item_description, category, subcategory, "
    "unit, minimum_stock, available_stock, supplier"
)


def list_materials(
    db: sqlite3.Connection,
    category: str | None = None,
    subcategory: str | None = None,
    search: str | None = None,
    low_stock_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> list[sqlite3.Row]:
    clauses: list[str] = []
    params: list[object] = []
    if category is not None and category.strip():
        clauses.append("category = ?")
        params.append(category.strip().lower())
    if subcategory is not None and subcategory.strip():
        clauses.append("subcategory = ?")
        params.append(subcategory.strip().lower())
    if search is not None and search.strip():
        term = f"%{search.strip().lower()}%"
        clauses.append("(item_name LIKE ? OR COALESCE(item_description, '') LIKE ? OR category LIKE ?)")
        params.extend([term, term, term])
    if low_stock_only:
        clauses.append("available_stock <= minimum_stock")

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return db.execute(
        f"SELECT {_MAT_COLS} FROM materials {where} ORDER BY item_id LIMIT ? OFFSET ?",
        [*params, limit, offset],
    ).fetchall()


def list_category_counts(db: sqlite3.Connection) -> list[sqlite3.Row]:
    return db.execute(
        "SELECT category, subcategory, COUNT(*) AS cnt "
        "FROM materials GROUP BY category, subcategory ORDER BY category, subcategory"
    ).fetchall()


def get_alert_counts(db: sqlite3.Connection) -> tuple[int, int, int]:
    total = db.execute("SELECT COUNT(*) FROM materials").fetchone()[0]
    low = db.execute("SELECT COUNT(*) FROM materials WHERE available_stock <= minimum_stock").fetchone()[0]
    zero = db.execute("SELECT COUNT(*) FROM materials WHERE available_stock = 0").fetchone()[0]
    return int(total), int(low), int(zero)


def get_by_id(db: sqlite3.Connection, item_id: int) -> sqlite3.Row | None:
    return db.execute(f"SELECT {_MAT_COLS} FROM materials WHERE item_id = ?", (item_id,)).fetchone()


def insert_material(
    db: sqlite3.Connection,
    item_name: str,
    item_description: str | None,
    category: str,
    subcategory: str | None,
    unit: str,
    minimum_stock: float,
    supplier: str | None,
) -> int:
    with db:
        cur = db.execute(
            "INSERT INTO materials("
            "item_name, item_description, category, subcategory, unit, minimum_stock, available_stock, supplier"
            ") VALUES (?, ?, ?, ?, ?, ?, 0.0, ?)",
            (item_name, item_description, category, subcategory, unit, minimum_stock, supplier),
        )
    return int(cur.lastrowid)


def update_material(db: sqlite3.Connection, item_id: int, updates: dict[str, object]) -> None:
    assignments = ", ".join(f"{col} = ?" for col in updates)
    values = list(updates.values()) + [item_id]
    with db:
        db.execute(f"UPDATE materials SET {assignments} WHERE item_id = ?", values)
