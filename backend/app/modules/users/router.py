"""HTTP router for users (issuers) management (Page 1)."""
import sqlite3

from fastapi import APIRouter, Depends, Query, Response, status

from backend.app.core.database import get_db
from backend.app.core.security import PERMISSION_CATALOG, require_admin_actor, require_auth_when_enabled
from backend.app.modules.users import service
from backend.app.modules.users.schemas import PermissionCatalogItem, UserCreate, UserOut, UserUpdate

router = APIRouter(prefix="/users", tags=["Users & Issuers"], dependencies=[Depends(require_auth_when_enabled)])


@router.get("/permissions-catalog", response_model=list[PermissionCatalogItem])
def get_permissions_catalog() -> list[PermissionCatalogItem]:
    return [PermissionCatalogItem(**item) for item in PERMISSION_CATALOG]


@router.get("", response_model=list[UserOut])
def list_users(
    search: str | None = Query(default=None),
    active_only: bool = Query(default=False),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: sqlite3.Connection = Depends(get_db),
) -> list[UserOut]:
    return service.list_users(db, search=search, active_only=active_only, limit=limit, offset=offset)


@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: sqlite3.Connection = Depends(get_db)) -> UserOut:
    return service.get_user(db, user_id)


@router.post(
    "",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin_actor)],
)
def create_user(payload: UserCreate, db: sqlite3.Connection = Depends(get_db)) -> UserOut:
    return service.create_user(db, payload)


@router.patch("/{user_id}", response_model=UserOut, dependencies=[Depends(require_admin_actor)])
def update_user(
    user_id: int, payload: UserUpdate, db: sqlite3.Connection = Depends(get_db)
) -> UserOut:
    return service.update_user(db, user_id, payload)


@router.delete(
    "/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin_actor)],
)
def delete_user(user_id: int, db: sqlite3.Connection = Depends(get_db)) -> Response:
    service.delete_user(db, user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
