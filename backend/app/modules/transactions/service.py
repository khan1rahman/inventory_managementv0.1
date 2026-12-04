"""Business logic for immutable IN/OUT stock transactions."""
import sqlite3

from backend.app.core.exceptions import ConflictError, NotFoundError
from backend.app.modules.materials import repository as materials_repo
from backend.app.modules.transactions import repository
from backend.app.modules.transactions.schemas import (
    BatchInRequest,
    TransactionCreate,
    TransactionOut,
    TransactionReceiptOut,
)
from backend.app.modules.users import repository as users_repo


def ensure_active_user_issuer(db: sqlite3.Connection, issuer_id: str) -> str:
    user = users_repo.get_by_username_with_hash(db, issuer_id)
    if user is None:
        raise NotFoundError(f"User/issuer '{issuer_id}' not found in users table")
    if not user["is_active"]:
        raise ConflictError(f"User/issuer '{issuer_id}' is inactive")
    return str(user["username"])


def list_transactions(
    db: sqlite3.Connection,
    item_id: int | None = None,
    transaction_type: str | None = None,
    issuer_id: str | None = None,
    sort_by: str = "id",
    sort_order: str = "desc",
    limit: int = 100,
    offset: int = 0,
) -> list[TransactionOut]:
    rows = repository.list_transactions(
        db,
        item_id=item_id,
        transaction_type=transaction_type,
        issuer_id=issuer_id,
        sort_by=sort_by,
        sort_order=sort_order,
        limit=limit,
        offset=offset,
    )
    return [TransactionOut(**dict(r)) for r in rows]


def get_transaction(db: sqlite3.Connection, transaction_id: int) -> TransactionOut:
    row = repository.get_by_id(db, transaction_id)
    if row is None:
        raise NotFoundError("Transaction not found")
    return TransactionOut(**dict(row))


def get_receipt(db: sqlite3.Connection, transaction_id: int) -> TransactionReceiptOut:
    row = repository.get_receipt(db, transaction_id)
    if row is None:
        raise NotFoundError("Transaction not found")
    data = dict(row)
    data["receipt_number"] = f"TX-{row['transaction_id']:06d}"
    return TransactionReceiptOut(**data)


def create_transaction(db: sqlite3.Connection, payload: TransactionCreate) -> TransactionOut:
    if materials_repo.get_by_id(db, payload.item_id) is None:
        raise NotFoundError("Material not found")
    canonical_issuer = ensure_active_user_issuer(db, payload.issuer_id)
    tx_id = repository.insert_transaction(
        db,
        item_id=payload.item_id,
        transaction_type=payload.transaction_type,
        quantity=payload.quantity,
        transaction_date=payload.transaction_date,
        issuer_id=canonical_issuer,
        remarks=payload.remarks,
        purpose=payload.purpose,
    )
    return get_transaction(db, tx_id)


def create_batch_in(db: sqlite3.Connection, payload: BatchInRequest) -> list[TransactionOut]:
    canonical_issuer = ensure_active_user_issuer(db, payload.issuer_id)
    lines: list[tuple[int, float, str | None]] = []
    for line in payload.items:
        if materials_repo.get_by_id(db, line.item_id) is None:
            raise NotFoundError(f"Material {line.item_id} not found")
        lines.append((line.item_id, line.quantity, line.remarks if line.remarks is not None else payload.remarks))
    tx_ids = repository.insert_batch_in(
        db,
        lines=lines,
        transaction_date=payload.transaction_date,
        issuer_id=canonical_issuer,
    )
    return [get_transaction(db, tx_id) for tx_id in tx_ids]
