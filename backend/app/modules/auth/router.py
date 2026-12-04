"""HTTP router for master login/logout (Page 1)."""
import sqlite3

from fastapi import APIRouter, Depends

from backend.app.core.config import get_settings
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user_optional, parse_permissions
from backend.app.modules.auth import service
from backend.app.modules.auth.schemas import AuthStatusOut, LoginRequest, LoginResponse
from backend.app.modules.users import repository as users_repo
from backend.app.modules.users.schemas import UserOut

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: sqlite3.Connection = Depends(get_db)) -> LoginResponse:
    return service.login(db, payload)


@router.post("/logout")
def logout() -> dict[str, str]:
    return {"status": "logged_out"}


@router.get("/me", response_model=AuthStatusOut)
def me(
    current_user: dict[str, object] | None = Depends(get_current_user_optional),
    db: sqlite3.Connection = Depends(get_db),
) -> AuthStatusOut:
    settings = get_settings()
    if current_user is not None:
        user_out = UserOut(
            user_id=int(current_user["user_id"]),  # type: ignore[arg-type]
            username=str(current_user["username"]),
            full_name=current_user["full_name"],  # type: ignore[arg-type]
            role=str(current_user["role"]),  # type: ignore[arg-type]
            permissions=list(current_user.get("permissions", [])),  # type: ignore[arg-type]
            is_active=bool(current_user["is_active"]),
            created_on=str(current_user["created_on"]),
        )
        return AuthStatusOut(auth_enforced=settings.auth_enabled, user=user_out)

    admin_row = users_repo.get_by_username_with_hash(db, "admin")
    fallback = (
        UserOut(
            user_id=admin_row["user_id"],
            username=admin_row["username"],
            full_name=admin_row["full_name"],
            role=admin_row["role"],
            permissions=parse_permissions(admin_row["permissions"], str(admin_row["role"])),
            is_active=bool(admin_row["is_active"]),
            created_on=admin_row["created_on"],
        )
        if admin_row is not None
        else None
    )
    return AuthStatusOut(auth_enforced=settings.auth_enabled, user=fallback)
