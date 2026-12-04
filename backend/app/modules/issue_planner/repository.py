"""SQLite repository for BOM issue preparation and atomic batch OUT."""
import sqlite3

_BOM_CHRONO_SQL = (
    "(substr(b.last_updated_on, 7, 2) || substr(b.last_updated_on, 4, 2) "
    "|| substr(b.last_updated_on, 1, 2) || substr(b.last_updated_on, 10, 5))"
)


def get_latest_bom_name(db: sqlite3.Connection, product_id: str) -> str | None:
    row = db.execute(
        f"SELECT lower(b.bom_name) AS bom_name FROM bom_table b "
        f"WHERE b.product_id = ? "
        f"GROUP BY lower(b.bom_name) "
        f"ORDER BY MAX({_BOM_CHRONO_SQL}) DESC, MAX(b.bom_id) DESC LIMIT 1",
        (product_id,),
    ).fetchone()
    return str(row["bom_name"]) if row is not None else None


def get_bom_with_stock(
    db: sqlite3.Connection, product_id: str, bom_name: str | None = None
) -> tuple[str | None, list[sqlite3.Row]]:
    resolved = bom_name.strip().lower() if bom_name else get_latest_bom_name(db, product_id)
    if resolved is None:
        return None, []
    rows = db.execute(
        "SELECT b.bom_id, lower(b.bom_name) AS bom_name, b.item_id, m.item_name, m.item_description, "
        "m.category, m.subcategory, m.unit, m.supplier, b.item_quantity, m.available_stock "
        "FROM bom_table b JOIN materials m ON m.item_id = b.item_id "
        "WHERE b.product_id = ? AND lower(b.bom_name) = ? ORDER BY b.bom_id",
        (product_id, resolved),
    ).fetchall()
    return resolved, rows


def insert_batch_out(
    db: sqlite3.Connection,
    lines: list[tuple[int, float, str | None, str | None]],
    transaction_date: str,
    issuer_id: str,
) -> list[int]:
    """Insert multiple OUT rows atomically; rollback all if any fails."""
    tx_ids: list[int] = []
    with db:
        db.execute("BEGIN IMMEDIATE")
        for item_id, qty, purpose, remarks in lines:
            cur = db.execute(
                "INSERT INTO transaction_table("
                "item_id, transaction_type, transaction_date, issuer_id, quantity, purpose, remarks"
                ") VALUES (?, 'OUT', ?, ?, ?, ?, ?)",
                (item_id, transaction_date, issuer_id, qty, purpose, remarks),
            )
            tx_ids.append(int(cur.lastrowid))
    return tx_ids
