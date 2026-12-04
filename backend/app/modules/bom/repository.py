"""SQLite repository for multi-BOM bom_table."""
import sqlite3

_BOM_SELECT = (
    "SELECT b.bom_id, b.product_id, b.bom_name, b.product_name, b.product_description, "
    "b.item_id, b.item_name, b.item_description, m.category, m.subcategory, m.unit, "
    "m.available_stock, b.supplier, b.item_quantity, b.created_by, b.created_on, b.last_updated_on "
    "FROM bom_table b "
    "JOIN materials m ON m.item_id = b.item_id"
)

_BOM_CHRONO_SQL = (
    "(substr(b.last_updated_on, 7, 2) || substr(b.last_updated_on, 4, 2) "
    "|| substr(b.last_updated_on, 1, 2) || substr(b.last_updated_on, 10, 5))"
)


def list_bom(
    db: sqlite3.Connection,
    product_id: str | None = None,
    bom_name: str | None = None,
    item_id: int | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[sqlite3.Row]:
    clauses: list[str] = []
    params: list[object] = []
    if product_id is not None and product_id.strip():
        clauses.append("b.product_id = ?")
        params.append(product_id.strip())
    if bom_name is not None and bom_name.strip():
        clauses.append("lower(b.bom_name) = ?")
        params.append(bom_name.strip().lower())
    if item_id is not None:
        clauses.append("b.item_id = ?")
        params.append(item_id)
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return db.execute(
        f"{_BOM_SELECT} {where} ORDER BY b.product_id, lower(b.bom_name), b.bom_id LIMIT ? OFFSET ?",
        [*params, limit, offset],
    ).fetchall()


def list_bom_groups(
    db: sqlite3.Connection,
    product_id: str | None = None,
) -> list[sqlite3.Row]:
    clauses: list[str] = []
    params: list[object] = []
    if product_id is not None and product_id.strip():
        clauses.append("b.product_id = ?")
        params.append(product_id.strip())
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return db.execute(
        "SELECT b.product_id, MAX(b.product_name) AS product_name, "
        "MAX(b.product_description) AS product_description, "
        "lower(b.bom_name) AS bom_name, MIN(b.created_by) AS created_by, "
        "COUNT(b.bom_id) AS item_count, MIN(b.created_on) AS created_on, "
        "MAX(b.last_updated_on) AS last_updated_on "
        f"FROM bom_table b {where} "
        f"GROUP BY b.product_id, lower(b.bom_name) "
        f"ORDER BY b.product_id, MAX({_BOM_CHRONO_SQL}) DESC, MIN(b.bom_id)",
        params,
    ).fetchall()


def get_by_id(db: sqlite3.Connection, bom_id: int) -> sqlite3.Row | None:
    return db.execute(f"{_BOM_SELECT} WHERE b.bom_id = ?", (bom_id,)).fetchone()


def insert_bom(
    db: sqlite3.Connection,
    product_id: str,
    bom_name: str,
    item_id: int,
    item_quantity: float | None,
    created_by: str,
) -> int:
    with db:
        cur = db.execute(
            "INSERT INTO bom_table(product_id, bom_name, item_id, item_quantity, created_by) "
            "VALUES (?, ?, ?, ?, ?)",
            (product_id, bom_name, item_id, item_quantity, created_by),
        )
    return int(cur.lastrowid)


def insert_bom_batch(
    db: sqlite3.Connection,
    product_id: str,
    bom_name: str,
    created_by: str,
    items: list[tuple[int, float]],
) -> list[int]:
    bom_ids: list[int] = []
    with db:
        db.execute("BEGIN IMMEDIATE")
        for item_id, qty in items:
            cur = db.execute(
                "INSERT INTO bom_table(product_id, bom_name, item_id, item_quantity, created_by) "
                "VALUES (?, ?, ?, ?, ?)",
                (product_id, bom_name, item_id, qty, created_by),
            )
            bom_ids.append(int(cur.lastrowid))
    return bom_ids


def update_bom(db: sqlite3.Connection, bom_id: int, updates: dict[str, object]) -> None:
    assignments = ", ".join(f"{col} = ?" for col in updates)
    values = list(updates.values()) + [bom_id]
    with db:
        db.execute(f"UPDATE bom_table SET {assignments} WHERE bom_id = ?", values)


def delete_bom(db: sqlite3.Connection, bom_id: int) -> None:
    with db:
        db.execute("DELETE FROM bom_table WHERE bom_id = ?", (bom_id,))
