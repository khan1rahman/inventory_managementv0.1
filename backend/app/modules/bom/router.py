"""HTTP router for Page 4 Products & Multi-BOM management."""
import sqlite3

from fastapi import APIRouter, Depends, Query, Response, status

from backend.app.core.database import get_db
from backend.app.core.security import get_current_user_optional, require_auth_when_enabled, require_permission
from backend.app.modules.bom import service
from backend.app.modules.bom.schemas import (
    BomBatchCreate,
    BomCreate,
    BomGroupSummary,
    BomOut,
    BomUpdate,
)

router = APIRouter(tags=["BOM"], dependencies=[Depends(require_auth_when_enabled)])


@router.get("/bom", response_model=list[BomOut])
def list_bom(
    product_id: str | None = Query(default=None),
    bom_name: str | None = Query(default=None),
    item_id: int | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: sqlite3.Connection = Depends(get_db),
) -> list[BomOut]:
    return service.list_bom(
        db,
        product_id=product_id,
        bom_name=bom_name,
        item_id=item_id,
        limit=limit,
        offset=offset,
    )


@router.get("/bom/groups", response_model=list[BomGroupSummary])
def list_all_bom_groups(
    product_id: str | None = Query(default=None),
    db: sqlite3.Connection = Depends(get_db),
) -> list[BomGroupSummary]:
    return service.list_bom_groups(db, product_id=product_id)


@router.get("/products/{product_id}/boms", response_model=list[BomGroupSummary])
def list_product_boms(
    product_id: str,
    db: sqlite3.Connection = Depends(get_db),
) -> list[BomGroupSummary]:
    return service.list_bom_groups(db, product_id=product_id)


@router.get("/products/{product_id}/bom", response_model=list[BomOut])
def list_product_bom(
    product_id: str,
    bom_name: str | None = Query(default=None),
    db: sqlite3.Connection = Depends(get_db),
) -> list[BomOut]:
    return service.list_product_bom(db, product_id, bom_name=bom_name)


@router.get("/bom/{bom_id}", response_model=BomOut)
def get_bom(bom_id: int, db: sqlite3.Connection = Depends(get_db)) -> BomOut:
    return service.get_bom(db, bom_id)


@router.post(
    "/bom",
    response_model=BomOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("bom:create"))],
)
def create_bom(
    payload: BomCreate,
    current_user: dict[str, object] | None = Depends(get_current_user_optional),
    db: sqlite3.Connection = Depends(get_db),
) -> BomOut:
    actor = str(current_user["username"]) if current_user is not None else None
    return service.create_bom(db, payload, actor_username=actor)


@router.post(
    "/bom/batch",
    response_model=list[BomOut],
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("bom:create"))],
)
def create_bom_batch(
    payload: BomBatchCreate,
    current_user: dict[str, object] | None = Depends(get_current_user_optional),
    db: sqlite3.Connection = Depends(get_db),
) -> list[BomOut]:
    actor = str(current_user["username"]) if current_user is not None else None
    return service.create_bom_batch(db, payload, actor_username=actor)


@router.patch(
    "/bom/{bom_id}",
    response_model=BomOut,
    dependencies=[Depends(require_permission("bom:update"))],
)
def update_bom(bom_id: int, payload: BomUpdate, db: sqlite3.Connection = Depends(get_db)) -> BomOut:
    return service.update_bom(db, bom_id, payload)


@router.delete(
    "/bom/{bom_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_permission("bom:delete"))],
)
def delete_bom(bom_id: int, db: sqlite3.Connection = Depends(get_db)) -> Response:
    service.delete_bom(db, bom_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
