"""HTTP router for stock IN/OUT transactions, sortable OUT history, and print receipts."""
import sqlite3
from typing import Literal

from fastapi import APIRouter, Depends, Query, status

from backend.app.core.database import get_db
from backend.app.core.security import assert_permission, get_current_user_optional, require_auth_when_enabled, require_permission
from backend.app.modules.transactions import service
from backend.app.modules.transactions.schemas import (
    BatchInRequest,
    TransactionCreate,
    TransactionOut,
    TransactionReceiptOut,
)

router = APIRouter(prefix="/transactions", tags=["Transactions"], dependencies=[Depends(require_auth_when_enabled)])


@router.get("", response_model=list[TransactionOut])
def list_transactions(
    item_id: int | None = Query(default=None),
    transaction_type: Literal["IN", "OUT"] | None = Query(default=None),
    issuer_id: str | None = Query(default=None),
    sort_by: Literal["id", "date", "issuer_id"] = Query(default="id"),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: sqlite3.Connection = Depends(get_db),
) -> list[TransactionOut]:
    return service.list_transactions(
        db,
        item_id=item_id,
        transaction_type=transaction_type,
        issuer_id=issuer_id,
        sort_by=sort_by,
        sort_order=sort_order,
        limit=limit,
        offset=offset,
    )


@router.get("/{transaction_id}", response_model=TransactionOut)
def get_transaction(transaction_id: int, db: sqlite3.Connection = Depends(get_db)) -> TransactionOut:
    return service.get_transaction(db, transaction_id)


@router.get("/{transaction_id}/receipt", response_model=TransactionReceiptOut)
def get_transaction_receipt(
    transaction_id: int, db: sqlite3.Connection = Depends(get_db)
) -> TransactionReceiptOut:
    return service.get_receipt(db, transaction_id)


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate,
    current_user: dict[str, object] | None = Depends(get_current_user_optional),
    db: sqlite3.Connection = Depends(get_db),
) -> TransactionOut:
    required_perm = "stock:in" if payload.transaction_type == "IN" else "stock:out"
    assert_permission(current_user, required_perm)
    return service.create_transaction(db, payload)


@router.post(
    "/batch-in",
    response_model=list[TransactionOut],
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("stock:in"))],
)
def create_batch_in(
    payload: BatchInRequest,
    db: sqlite3.Connection = Depends(get_db),
) -> list[TransactionOut]:
    return service.create_batch_in(db, payload)
