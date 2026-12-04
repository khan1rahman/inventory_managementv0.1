"""Business logic for users (issuers)."""
import json
import sqlite3

from backend.app.core.exceptions import ConflictError, NotFoundError
from backend.app.core.security import parse_permissions
from backend.app.modules.users import repository
from backend.app.modules.users.schemas import UserCreate, UserOut, UserUpdate
from database.operations import hash_password


def _to_out(row: sqlite3.Row) -> UserOut:
    data = dict(row)
    data["is_active"] = bool(data["is_active"])
    data["permissions"] = parse_permissions(data.get("permissions"), str(data["role"]))
    return UserOut(**data)


def list_users(
    db: sqlite3.Connection,
    search: str | None = None,
    active_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> list[UserOut]:
    return [_to_out(r) for r in repository.list_users(db, search, active_only, limit, offset)]


def get_user(db: sqlite3.Connection, user_id: int) -> UserOut:
    row = repository.get_by_id(db, user_id)
    if row is None:
        raise NotFoundError("User not found")
    return _to_out(row)


def create_user(db: sqlite3.Connection, payload: UserCreate) -> UserOut:
    perms = ["*"] if payload.role == "admin" else payload.permissions
    user_id = repository.insert_user(
        db,
        username=payload.username,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        role=payload.role,
        permissions_json=json.dumps(perms),
        is_active=1 if payload.is_active else 0,
    )
    return get_user(db, user_id)


def update_user(db: sqlite3.Connection, user_id: int, payload: UserUpdate) -> UserOut:
    existing = repository.get_by_id(db, user_id)
    if existing is None:
        raise NotFoundError("User not found")
    updates = payload.model_dump(exclude_unset=True)
    if "password" in updates:
        password = updates.pop("password")
        updates["password_hash"] = hash_password(password)
    if "permissions" in updates:
        updates["permissions"] = json.dumps(updates["permissions"])
    if "is_active" in updates:
        if existing["username"] == "admin" and not updates["is_active"]:
            raise ConflictError("Default admin user cannot be deactivated")
        updates["is_active"] = 1 if updates["is_active"] else 0
    if "role" in updates and existing["username"] == "admin" and updates["role"] != "admin":
        raise ConflictError("Default admin user role cannot be downgraded")
    if updates:
        repository.update_user(db, user_id, updates)
    return get_user(db, user_id)


def delete_user(db: sqlite3.Connection, user_id: int) -> None:
    existing = repository.get_by_id(db, user_id)
    if existing is None:
        raise NotFoundError("User not found")
    if existing["username"] == "admin":
        raise ConflictError("Default admin user cannot be deleted")
    repository.delete_user(db, user_id)
