"""HTTP router for Page 4 Products registry."""
import sqlite3

from fastapi import APIRouter, Depends, Query, Response, status

from backend.app.core.database import get_db
from backend.app.core.security import require_auth_when_enabled, require_permission
from backend.app.modules.products import service
from backend.app.modules.products.schemas import ProductCreate, ProductOut, ProductUpdate

router = APIRouter(prefix="/products", tags=["Products"], dependencies=[Depends(require_auth_when_enabled)])


@router.get("", response_model=list[ProductOut])
def list_products(
    search: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: sqlite3.Connection = Depends(get_db),
) -> list[ProductOut]:
    return service.list_products(db, search=search, limit=limit, offset=offset)


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: str, db: sqlite3.Connection = Depends(get_db)) -> ProductOut:
    return service.get_product(db, product_id)


@router.post(
    "",
    response_model=ProductOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("products:create"))],
)
def create_product(payload: ProductCreate, db: sqlite3.Connection = Depends(get_db)) -> ProductOut:
    return service.create_product(db, payload)


@router.patch(
    "/{product_id}",
    response_model=ProductOut,
    dependencies=[Depends(require_permission("products:update"))],
)
def update_product(
    product_id: str, payload: ProductUpdate, db: sqlite3.Connection = Depends(get_db)
) -> ProductOut:
    return service.update_product(db, product_id, payload)


@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_permission("products:delete"))],
)
def delete_product(product_id: str, db: sqlite3.Connection = Depends(get_db)) -> Response:
    service.delete_product(db, product_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
