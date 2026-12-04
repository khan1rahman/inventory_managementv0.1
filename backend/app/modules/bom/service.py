"""Business logic for multi-BOM Bill of Materials."""
import sqlite3

from backend.app.core.exceptions import ConflictError, DomainValidationError, NotFoundError
from backend.app.modules.bom import repository
from backend.app.modules.bom.schemas import (
    BomBatchCreate,
    BomCreate,
    BomGroupSummary,
    BomOut,
    BomUpdate,
)
from backend.app.modules.materials import repository as materials_repo
from backend.app.modules.products import repository as products_repo
from backend.app.modules.transactions import service as tx_service


def list_bom(
    db: sqlite3.Connection,
    product_id: str | None = None,
    bom_name: str | None = None,
    item_id: int | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[BomOut]:
    rows = repository.list_bom(
        db,
        product_id=product_id,
        bom_name=bom_name,
        item_id=item_id,
        limit=limit,
        offset=offset,
    )
    return [BomOut(**dict(r)) for r in rows]


def list_bom_groups(db: sqlite3.Connection, product_id: str | None = None) -> list[BomGroupSummary]:
    if product_id is not None and products_repo.get_by_id(db, product_id) is None:
        raise NotFoundError("Product not found")
    return [BomGroupSummary(**dict(r)) for r in repository.list_bom_groups(db, product_id=product_id)]


def list_product_bom(
    db: sqlite3.Connection, product_id: str, bom_name: str | None = None
) -> list[BomOut]:
    if products_repo.get_by_id(db, product_id) is None:
        raise NotFoundError("Product not found")
    return list_bom(db, product_id=product_id, bom_name=bom_name, limit=1000, offset=0)


def get_bom(db: sqlite3.Connection, bom_id: int) -> BomOut:
    row = repository.get_by_id(db, bom_id)
    if row is None:
        raise NotFoundError("BOM row not found")
    return BomOut(**dict(row))


def _resolve_creator(db: sqlite3.Connection, actor_username: str | None, payload_creator: str | None) -> str:
    candidate = payload_creator or actor_username or "admin"
    return tx_service.ensure_active_user_issuer(db, candidate)


def create_bom(
    db: sqlite3.Connection, payload: BomCreate, actor_username: str | None = None
) -> BomOut:
    if products_repo.get_by_id(db, payload.product_id) is None:
        raise NotFoundError("Product not found")
    if materials_repo.get_by_id(db, payload.item_id) is None:
        raise NotFoundError("Material not found in materials table. Add material first.")
    creator = _resolve_creator(db, actor_username, payload.created_by)
    bom_id = repository.insert_bom(
        db,
        product_id=payload.product_id,
        bom_name=payload.bom_name,
        item_id=payload.item_id,
        item_quantity=payload.item_quantity,
        created_by=creator,
    )
    return get_bom(db, bom_id)


def create_bom_batch(
    db: sqlite3.Connection, payload: BomBatchCreate, actor_username: str | None = None
) -> list[BomOut]:
    if products_repo.get_by_id(db, payload.product_id) is None:
        raise NotFoundError("Product not found")
    creator = _resolve_creator(db, actor_username, payload.created_by)
    seen: set[int] = set()
    lines: list[tuple[int, float]] = []
    for line in payload.items:
        if line.item_id in seen:
            raise ConflictError(f"Duplicate item_id {line.item_id} in BOM '{payload.bom_name}'")
        seen.add(line.item_id)
        if materials_repo.get_by_id(db, line.item_id) is None:
            raise NotFoundError(f"Material {line.item_id} not found in materials table. Add material first.")
        lines.append((line.item_id, line.item_quantity))
    bom_ids = repository.insert_bom_batch(
        db,
        product_id=payload.product_id,
        bom_name=payload.bom_name,
        created_by=creator,
        items=lines,
    )
    return [get_bom(db, bom_id) for bom_id in bom_ids]


def update_bom(db: sqlite3.Connection, bom_id: int, payload: BomUpdate) -> BomOut:
    if repository.get_by_id(db, bom_id) is None:
        raise NotFoundError("BOM row not found")
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return get_bom(db, bom_id)
    if "item_id" in updates:
        if updates["item_id"] is None:
            raise DomainValidationError("item_id cannot be null")
        if materials_repo.get_by_id(db, int(updates["item_id"])) is None:
            raise NotFoundError("Material not found in materials table")
    repository.update_bom(db, bom_id, updates)
    return get_bom(db, bom_id)


def delete_bom(db: sqlite3.Connection, bom_id: int) -> None:
    if repository.get_by_id(db, bom_id) is None:
        raise NotFoundError("BOM row not found")
    repository.delete_bom(db, bom_id)
