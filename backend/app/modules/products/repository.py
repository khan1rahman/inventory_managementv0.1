"""SQLite repository for products table."""
import sqlite3

from database.operations import create_product as db_create_product


def list_products(
    db: sqlite3.Connection,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[sqlite3.Row]:
    clauses: list[str] = []
    params: list[object] = []
    if search is not None and search.strip():
        term = f"%{search.strip().lower()}%"
        clauses.append("(lower(p.product_id) LIKE ? OR p.product_name LIKE ? OR COALESCE(p.product_description, '') LIKE ?)")
        params.extend([term, term, term])
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return db.execute(
        "SELECT p.product_id, p.product_name, p.product_description, COUNT(b.bom_id) AS bom_items_count "
        f"FROM products p LEFT JOIN bom_table b ON b.product_id = p.product_id "
        f"{where} GROUP BY p.product_id ORDER BY p.product_id LIMIT ? OFFSET ?",
        [*params, limit, offset],
    ).fetchall()


def get_by_id(db: sqlite3.Connection, product_id: str) -> sqlite3.Row | None:
    return db.execute(
        "SELECT p.product_id, p.product_name, p.product_description, COUNT(b.bom_id) AS bom_items_count "
        "FROM products p LEFT JOIN bom_table b ON b.product_id = p.product_id "
        "WHERE p.product_id = ? GROUP BY p.product_id",
        (product_id,),
    ).fetchone()


def insert_product(db: sqlite3.Connection, product_name: str, product_description: str | None) -> str:
    return db_create_product(db, product_name, product_description)


def update_product(db: sqlite3.Connection, product_id: str, updates: dict[str, object]) -> None:
    assignments = ", ".join(f"{col} = ?" for col in updates)
    values = list(updates.values()) + [product_id]
    with db:
        db.execute(f"UPDATE products SET {assignments} WHERE product_id = ?", values)


def delete_product(db: sqlite3.Connection, product_id: str) -> None:
    with db:
        db.execute("DELETE FROM products WHERE product_id = ?", (product_id,))
