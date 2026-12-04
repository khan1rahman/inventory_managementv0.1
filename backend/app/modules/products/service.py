"""Business logic for products."""
import sqlite3

from backend.app.core.exceptions import NotFoundError
from backend.app.modules.products import repository
from backend.app.modules.products.schemas import ProductCreate, ProductOut, ProductUpdate


def list_products(
    db: sqlite3.Connection,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[ProductOut]:
    rows = repository.list_products(db, search=search, limit=limit, offset=offset)
    return [ProductOut(**dict(r)) for r in rows]


def get_product(db: sqlite3.Connection, product_id: str) -> ProductOut:
    row = repository.get_by_id(db, product_id)
    if row is None:
        raise NotFoundError("Product not found")
    return ProductOut(**dict(row))


def create_product(db: sqlite3.Connection, payload: ProductCreate) -> ProductOut:
    product_id = repository.insert_product(db, payload.product_name, payload.product_description)
    return get_product(db, product_id)


def update_product(db: sqlite3.Connection, product_id: str, payload: ProductUpdate) -> ProductOut:
    if repository.get_by_id(db, product_id) is None:
        raise NotFoundError("Product not found")
    updates = payload.model_dump(exclude_unset=True)
    if updates:
        repository.update_product(db, product_id, updates)
    return get_product(db, product_id)


def delete_product(db: sqlite3.Connection, product_id: str) -> None:
    if repository.get_by_id(db, product_id) is None:
        raise NotFoundError("Product not found")
    repository.delete_product(db, product_id)
