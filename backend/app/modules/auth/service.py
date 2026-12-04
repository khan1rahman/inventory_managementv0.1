"""Authentication service."""
import sqlite3

from backend.app.core.config import get_settings
from backend.app.core.exceptions import UnauthorizedError
from backend.app.core.security import create_access_token, parse_permissions
from backend.app.modules.auth.schemas import LoginRequest, LoginResponse
from backend.app.modules.users import repository as users_repo
from backend.app.modules.users.schemas import UserOut
from database.operations import verify_password


def login(db: sqlite3.Connection, payload: LoginRequest) -> LoginResponse:
    row = users_repo.get_by_username_with_hash(db, payload.username.strip())
    if row is None or not row["is_active"] or not verify_password(payload.password, row["password_hash"]):
        raise UnauthorizedError("Invalid username or password")
    token = create_access_token(int(row["user_id"]), row["username"], row["role"])
    user = UserOut(
        user_id=row["user_id"],
        username=row["username"],
        full_name=row["full_name"],
        role=row["role"],
        permissions=parse_permissions(row["permissions"], str(row["role"])),
        is_active=bool(row["is_active"]),
        created_on=row["created_on"],
    )
    return LoginResponse(
        access_token=token,
        auth_enforced=get_settings().auth_enabled,
        user=user,
    )
