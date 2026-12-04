"""SQLite repository for users table."""
import sqlite3

_USER_COLS = "user_id, username, full_name, role, permissions, is_active, created_on"


def list_users(
    db: sqlite3.Connection,
    search: str | None = None,
    active_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> list[sqlite3.Row]:
    clauses: list[str] = []
    params: list[object] = []
    if search:
        term = f"%{search.strip().lower()}%"
        clauses.append("(username LIKE ? OR COALESCE(full_name, '') LIKE ?)")
        params.extend([term, term])
    if active_only:
        clauses.append("is_active = 1")
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return db.execute(
        f"SELECT {_USER_COLS} FROM users {where} ORDER BY user_id LIMIT ? OFFSET ?",
        [*params, limit, offset],
    ).fetchall()


def get_by_id(db: sqlite3.Connection, user_id: int) -> sqlite3.Row | None:
    return db.execute(f"SELECT {_USER_COLS} FROM users WHERE user_id = ?", (user_id,)).fetchone()


def get_by_username_with_hash(db: sqlite3.Connection, username: str) -> sqlite3.Row | None:
    return db.execute(
        f"SELECT {_USER_COLS}, password_hash FROM users WHERE lower(username) = lower(?)",
        (username,),
    ).fetchone()


def insert_user(
    db: sqlite3.Connection,
    username: str,
    full_name: str | None,
    password_hash: str,
    role: str,
    permissions_json: str,
    is_active: int,
) -> int:
    with db:
        cur = db.execute(
            "INSERT INTO users(username, full_name, password_hash, role, permissions, is_active) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (username, full_name, password_hash, role, permissions_json, is_active),
        )
    return int(cur.lastrowid)


def update_user(db: sqlite3.Connection, user_id: int, updates: dict[str, object]) -> None:
    assignments = ", ".join(f"{col} = ?" for col in updates)
    values = list(updates.values()) + [user_id]
    with db:
        db.execute(f"UPDATE users SET {assignments} WHERE user_id = ?", values)


def delete_user(db: sqlite3.Connection, user_id: int) -> None:
    with db:
        db.execute("DELETE FROM users WHERE user_id = ?", (user_id,))
