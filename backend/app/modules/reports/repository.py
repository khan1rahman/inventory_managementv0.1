"""SQLite repository for monthly report aggregation and history persistence."""
import sqlite3


def aggregate_material_movements(db: sqlite3.Connection, report_month: str) -> list[sqlite3.Row]:
    return db.execute(
        "SELECT m.item_id, m.item_name, m.item_description, m.category, m.subcategory, m.unit, "
        "m.available_stock AS current_stock, m.minimum_stock, "
        "COALESCE(SUM(CASE WHEN t.transaction_type = 'IN' THEN 1 ELSE 0 END), 0) AS in_count, "
        "COALESCE(SUM(CASE WHEN t.transaction_type = 'OUT' THEN 1 ELSE 0 END), 0) AS out_count, "
        "COALESCE(SUM(CASE WHEN t.transaction_type = 'IN' THEN t.quantity ELSE 0 END), 0.0) AS total_in, "
        "COALESCE(SUM(CASE WHEN t.transaction_type = 'OUT' THEN t.quantity ELSE 0 END), 0.0) AS total_out "
        "FROM materials m "
        "LEFT JOIN transaction_table t "
        "ON t.item_id = m.item_id AND substr(t.transaction_date, 4, 5) = ? "
        "GROUP BY m.item_id "
        "HAVING in_count > 0 OR out_count > 0 OR m.available_stock <= m.minimum_stock OR m.available_stock = 0 "
        "ORDER BY m.item_id",
        (report_month,),
    ).fetchall()


def has_auto_report_for_month(db: sqlite3.Connection, report_month: str) -> bool:
    row = db.execute(
        "SELECT 1 FROM monthly_reports WHERE report_month = ? AND lower(generated_by) = 'system' LIMIT 1",
        (report_month,),
    ).fetchone()
    return row is not None


def aggregate_user_movements(db: sqlite3.Connection, report_month: str) -> list[sqlite3.Row]:
    return db.execute(
        "SELECT issuer_id, "
        "SUM(CASE WHEN transaction_type = 'IN' THEN 1 ELSE 0 END) AS in_count, "
        "SUM(CASE WHEN transaction_type = 'OUT' THEN 1 ELSE 0 END) AS out_count, "
        "COALESCE(SUM(CASE WHEN transaction_type = 'IN' THEN quantity ELSE 0 END), 0.0) AS total_in_qty, "
        "COALESCE(SUM(CASE WHEN transaction_type = 'OUT' THEN quantity ELSE 0 END), 0.0) AS total_out_qty "
        "FROM transaction_table WHERE substr(transaction_date, 4, 5) = ? "
        "GROUP BY issuer_id ORDER BY issuer_id",
        (report_month,),
    ).fetchall()


def insert_saved_report(
    db: sqlite3.Connection,
    report_month: str,
    generated_by: str,
    report_data_json: str,
    remarks: str | None,
) -> int:
    with db:
        cur = db.execute(
            "INSERT INTO monthly_reports(report_month, generated_by, report_data, remarks) "
            "VALUES (?, ?, ?, ?)",
            (report_month, generated_by, report_data_json, remarks),
        )
    return int(cur.lastrowid)


def list_saved_reports(
    db: sqlite3.Connection,
    report_month: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[sqlite3.Row]:
    where = "WHERE report_month = ?" if report_month else ""
    params: list[object] = [report_month] if report_month else []
    return db.execute(
        f"SELECT report_id, report_month, generated_on, generated_by, remarks "
        f"FROM monthly_reports {where} ORDER BY report_id DESC LIMIT ? OFFSET ?",
        [*params, limit, offset],
    ).fetchall()


def get_saved_report(db: sqlite3.Connection, report_id: int) -> sqlite3.Row | None:
    return db.execute(
        "SELECT report_id, report_month, generated_on, generated_by, report_data, remarks "
        "FROM monthly_reports WHERE report_id = ?",
        (report_id,),
    ).fetchone()


def delete_saved_report(db: sqlite3.Connection, report_id: int) -> None:
    with db:
        db.execute("DELETE FROM monthly_reports WHERE report_id = ?", (report_id,))
