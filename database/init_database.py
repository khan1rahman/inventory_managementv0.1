"""Idempotently initialize the persistent SQLite database."""
import os
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database.operations import hash_password

DB_PATH = Path(os.environ.get("INVENTORY_DB_PATH", ROOT / "data" / "inventory_manager.db"))
SCHEMA = Path(__file__).with_name("schema.sql")


def _table_columns(connection: sqlite3.Connection, table_name: str) -> set[str]:
    return {r[1] for r in connection.execute(f"PRAGMA table_info({table_name})").fetchall()}


def _needs_transaction_table_rebuild(connection: sqlite3.Connection) -> bool:
    row = connection.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='transaction_table'"
    ).fetchone()
    if row is None:
        return False
    cols = {r[1]: r for r in connection.execute("PRAGMA table_info(transaction_table)").fetchall()}
    issuer_notnull = cols.get("issuer_id", (None, None, None, 0))[3]
    ddl = row[0] or ""
    return issuer_notnull == 0 or "[0-9][0-9]/[0-9][0-9]/[0-9][0-9] [0-9][0-9]:[0-9][0-9]" not in ddl


def _needs_products_rebuild(connection: sqlite3.Connection) -> bool:
    row = connection.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='products'"
    ).fetchone()
    if row is None:
        return False
    ddl = row[0] or ""
    return (
        "DEVICE[0-9][0-9]*" not in ddl
        or "length(trim(product_name)) > 0" not in ddl
    )


def _needs_bom_table_rebuild(connection: sqlite3.Connection) -> bool:
    row = connection.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='bom_table'"
    ).fetchone()
    if row is None:
        return False
    cols = _table_columns(connection, "bom_table")
    ddl = row[0] or ""
    return (
        "%H:%M:%f" in ddl
        or "item_quantity REAL DEFAULT NULL" not in ddl
        or "bom_name" not in cols
        or "created_by" not in cols
        or "UNIQUE (product_id, bom_name, item_id)" not in ddl
    )


def _apply_non_destructive_column_migrations(connection: sqlite3.Connection) -> None:
    if "transaction_table" in {
        r[0] for r in connection.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    } and "purpose" not in _table_columns(connection, "transaction_table"):
        connection.execute("ALTER TABLE transaction_table ADD COLUMN purpose TEXT DEFAULT NULL")
    if "users" in {
        r[0] for r in connection.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    } and "permissions" not in _table_columns(connection, "users"):
        connection.execute("ALTER TABLE users ADD COLUMN permissions TEXT NOT NULL DEFAULT '[]'")
    if "bom_name" in _table_columns(connection, "bom_table"):
        connection.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS uq_bom_table_identity "
            "ON bom_table(product_id, lower(bom_name), item_id)"
        )


def get_db_path() -> Path:
    return Path(os.environ.get("INVENTORY_DB_PATH", ROOT / "data" / "inventory_manager.db"))


def initialize(db_path: Path | None = None) -> Path:
    target = Path(db_path) if db_path is not None else get_db_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(target, timeout=30, isolation_level=None)
    try:
        connection.execute("PRAGMA busy_timeout = 30000")
        connection.execute("PRAGMA journal_mode = WAL")
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("BEGIN IMMEDIATE")
        if _needs_transaction_table_rebuild(connection):
            if connection.execute("SELECT COUNT(*) FROM transaction_table").fetchone()[0] == 0:
                connection.execute("DROP TABLE transaction_table")
        if _needs_bom_table_rebuild(connection):
            if connection.execute("SELECT COUNT(*) FROM bom_table").fetchone()[0] == 0:
                connection.execute("DROP TABLE bom_table")
        if _needs_products_rebuild(connection):
            prod_count = connection.execute("SELECT COUNT(*) FROM products").fetchone()[0]
            bom_count = connection.execute("SELECT COUNT(*) FROM bom_table").fetchone()[0]
            if prod_count == 0 and bom_count == 0:
                connection.execute("DROP TABLE products")
        connection.commit()
        connection.executescript("BEGIN IMMEDIATE;\n" + SCHEMA.read_text(encoding="utf-8") + "\nCOMMIT;")
        _apply_non_destructive_column_migrations(connection)
        if connection.execute("SELECT 1 FROM users WHERE lower(username) = 'admin'").fetchone() is None:
            admin_pw = os.environ.get("INVENTORY_ADMIN_PASSWORD", "admin123")
            connection.execute("BEGIN IMMEDIATE")
            connection.execute(
                "INSERT INTO users(username, full_name, password_hash, role, permissions, is_active) "
                "VALUES ('admin', 'administrator', ?, 'admin', '[\"*\"]', 1)",
                (hash_password(admin_pw),),
            )
            connection.commit()
        else:
            connection.execute(
                "UPDATE users SET permissions = '[\"*\"]' WHERE lower(username) = 'admin' AND permissions = '[]'"
            )
    except Exception:
        if connection.in_transaction:
            connection.rollback()
        raise
    finally:
        connection.close()
    return target


if __name__ == "__main__":
    print(f"Initialized {initialize()}")
