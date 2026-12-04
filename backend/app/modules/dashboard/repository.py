"""SQLite queries for dashboard summary and global search."""
import sqlite3


def get_counts(db: sqlite3.Connection) -> dict[str, int]:
    return {
        "total_materials": db.execute("SELECT COUNT(*) FROM materials").fetchone()[0],
        "low_stock_count": db.execute("SELECT COUNT(*) FROM materials WHERE available_stock <= minimum_stock").fetchone()[0],
        "zero_stock_count": db.execute("SELECT COUNT(*) FROM materials WHERE available_stock = 0").fetchone()[0],
        "in_stock_count": db.execute("SELECT COUNT(*) FROM materials WHERE available_stock > 0").fetchone()[0],
        "total_products": db.execute("SELECT COUNT(*) FROM products").fetchone()[0],
        "total_bom_rows": db.execute("SELECT COUNT(*) FROM bom_table").fetchone()[0],
        "total_users": db.execute("SELECT COUNT(*) FROM users").fetchone()[0],
    }


def get_alerts(db: sqlite3.Connection, limit: int = 20) -> list[sqlite3.Row]:
    return db.execute(
        "SELECT item_id, item_name, item_description, category, subcategory, "
        "unit, minimum_stock, available_stock, supplier "
        "FROM materials WHERE available_stock <= minimum_stock "
        "ORDER BY (available_stock - minimum_stock) ASC, item_id ASC LIMIT ?",
        (limit,),
    ).fetchall()


def get_last_transaction(db: sqlite3.Connection, tx_type: str) -> sqlite3.Row | None:
    return db.execute(
        "SELECT t.transaction_id, t.item_id, m.item_name, m.item_description, m.unit, "
        "m.supplier, t.transaction_type, t.transaction_date, t.issuer_id, t.quantity, t.purpose, t.remarks "
        "FROM transaction_table t JOIN materials m ON m.item_id = t.item_id "
        "WHERE t.transaction_type = ? ORDER BY t.transaction_id DESC LIMIT 1",
        (tx_type,),
    ).fetchone()


def get_latest_report(db: sqlite3.Connection) -> sqlite3.Row | None:
    return db.execute(
        "SELECT report_id, report_month, generated_on, generated_by, remarks "
        "FROM monthly_reports ORDER BY report_id DESC LIMIT 1"
    ).fetchone()


def get_product_chips(db: sqlite3.Connection) -> list[sqlite3.Row]:
    return db.execute(
        "SELECT p.product_id, p.product_name, p.product_description, COUNT(b.bom_id) AS bom_items_count "
        "FROM products p LEFT JOIN bom_table b ON b.product_id = p.product_id "
        "GROUP BY p.product_id ORDER BY p.product_id"
    ).fetchall()
