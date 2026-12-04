"""SQLite repository for transaction_table."""
import sqlite3

from backend.app.core.validators import CHRONO_DATE_SQL
from database.operations import record_stock

_TX_JOIN_SELECT = (
    "SELECT t.transaction_id, t.item_id, m.item_name, m.item_description, m.category, m.subcategory, "
    "m.unit, m.supplier, m.available_stock, t.transaction_type, t.transaction_date, "
    "t.issuer_id, t.quantity, t.purpose, t.remarks "
    "FROM transaction_table t JOIN materials m ON m.item_id = t.item_id"
)

_SORT_COLUMNS = {
    "id": "t.transaction_id",
    "date": f"{CHRONO_DATE_SQL}, t.transaction_id",
    "issuer_id": "lower(t.issuer_id), t.transaction_id",
}


def list_transactions(
    db: sqlite3.Connection,
    item_id: int | None = None,
    transaction_type: str | None = None,
    issuer_id: str | None = None,
    sort_by: str = "id",
    sort_order: str = "desc",
    limit: int = 100,
    offset: int = 0,
) -> list[sqlite3.Row]:
    clauses: list[str] = []
    params: list[object] = []
    if item_id is not None:
        clauses.append("t.item_id = ?")
        params.append(item_id)
    if transaction_type is not None and transaction_type.strip():
        clauses.append("t.transaction_type = ?")
        params.append(transaction_type.strip())
    if issuer_id is not None and issuer_id.strip():
        clauses.append("lower(t.issuer_id) = ?")
        params.append(issuer_id.strip().lower())

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    order_expr = _SORT_COLUMNS.get(sort_by, "t.transaction_id")
    direction = "ASC" if sort_order.lower() == "asc" else "DESC"
    if sort_by == "date":
        order_clause = f"{CHRONO_DATE_SQL} {direction}, t.transaction_id {direction}"
    elif sort_by == "issuer_id":
        order_clause = f"lower(t.issuer_id) {direction}, t.transaction_id {direction}"
    else:
        order_clause = f"{order_expr} {direction}"

    return db.execute(
        f"{_TX_JOIN_SELECT} {where} ORDER BY {order_clause} LIMIT ? OFFSET ?",
        [*params, limit, offset],
    ).fetchall()


def get_by_id(db: sqlite3.Connection, transaction_id: int) -> sqlite3.Row | None:
    return db.execute(f"{_TX_JOIN_SELECT} WHERE t.transaction_id = ?", (transaction_id,)).fetchone()


def get_receipt(db: sqlite3.Connection, transaction_id: int) -> sqlite3.Row | None:
    return db.execute(
        "SELECT t.transaction_id, t.transaction_type, t.transaction_date, t.issuer_id, "
        "u.full_name AS issuer_name, t.item_id, m.item_name, m.item_description, m.category, m.subcategory, "
        "m.unit, t.quantity, m.available_stock AS balance_after, t.purpose, t.remarks "
        "FROM transaction_table t "
        "JOIN materials m ON m.item_id = t.item_id "
        "LEFT JOIN users u ON lower(u.username) = lower(t.issuer_id) "
        "WHERE t.transaction_id = ?",
        (transaction_id,),
    ).fetchone()


def insert_transaction(
    db: sqlite3.Connection,
    item_id: int,
    transaction_type: str,
    quantity: float,
    transaction_date: str,
    issuer_id: str,
    remarks: str | None,
    purpose: str | None = None,
) -> int:
    return record_stock(
        db,
        item_id=item_id,
        transaction_type=transaction_type,
        quantity=quantity,
        transaction_date=transaction_date,
        issuer_id=issuer_id,
        remarks=remarks,
        purpose=purpose,
    )


def insert_batch_in(
    db: sqlite3.Connection,
    lines: list[tuple[int, float, str | None]],
    transaction_date: str,
    issuer_id: str,
) -> list[int]:
    """Insert multiple IN rows atomically; rollback all if any fails."""
    tx_ids: list[int] = []
    with db:
        db.execute("BEGIN IMMEDIATE")
        for item_id, qty, remarks in lines:
            cur = db.execute(
                "INSERT INTO transaction_table("
                "item_id, transaction_type, transaction_date, issuer_id, quantity, purpose, remarks"
                ") VALUES (?, 'IN', ?, ?, ?, NULL, ?)",
                (item_id, transaction_date, issuer_id, qty, remarks),
            )
            tx_ids.append(int(cur.lastrowid))
    return tx_ids
