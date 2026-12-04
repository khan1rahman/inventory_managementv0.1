"""Business logic for BOM-based material issue preparation and batch OUT."""
import sqlite3

from backend.app.core.exceptions import ConflictError, NotFoundError
from backend.app.modules.issue_planner import repository
from backend.app.modules.issue_planner.schemas import (
    BatchIssueRequest,
    BatchIssueResponse,
    PrepareFromBomRequest,
    PrepareFromBomResponse,
    PreparedIssueItemOut,
)
from backend.app.modules.materials import repository as materials_repo
from backend.app.modules.products import repository as products_repo
from backend.app.modules.transactions import service as tx_service


def prepare_from_bom(db: sqlite3.Connection, payload: PrepareFromBomRequest) -> PrepareFromBomResponse:
    product = products_repo.get_by_id(db, payload.product_id)
    if product is None:
        raise NotFoundError("Product not found")
    resolved_bom_name, rows = repository.get_bom_with_stock(
        db, payload.product_id, bom_name=payload.bom_name
    )
    items: list[PreparedIssueItemOut] = []
    all_ready = bool(rows)
    for row in rows:
        per_unit = row["item_quantity"]
        avail = float(row["available_stock"])
        if per_unit is None:
            req = None
            shortage = None
            can_issue = False
            status_label = "missing_bom_quantity"
            all_ready = False
        else:
            req = round(float(per_unit) * payload.product_quantity, 6)
            shortage = round(max(0.0, req - avail), 6)
            can_issue = avail >= req
            status_label = "ready" if can_issue else "insufficient_stock"
            if not can_issue:
                all_ready = False
        items.append(
            PreparedIssueItemOut(
                bom_id=row["bom_id"],
                item_id=row["item_id"],
                item_name=row["item_name"],
                item_description=row["item_description"],
                category=row["category"],
                subcategory=row["subcategory"],
                unit=row["unit"],
                supplier=row["supplier"],
                bom_quantity_per_unit=per_unit,
                required_quantity=req,
                available_stock=avail,
                shortage=shortage,
                can_issue=can_issue,
                status=status_label,
            )
        )
    return PrepareFromBomResponse(
        product_id=product["product_id"],
        product_name=product["product_name"],
        bom_name=resolved_bom_name,
        product_quantity=payload.product_quantity,
        all_ready=all_ready,
        items=items,
    )


def commit_batch_issue(db: sqlite3.Connection, payload: BatchIssueRequest) -> BatchIssueResponse:
    canonical_issuer = tx_service.ensure_active_user_issuer(db, payload.issuer_id)
    seen: set[int] = set()
    lines: list[tuple[int, float, str | None, str | None]] = []
    for line in payload.items:
        if line.item_id in seen:
            raise ConflictError(f"Duplicate item_id {line.item_id} in batch issue")
        seen.add(line.item_id)
        if materials_repo.get_by_id(db, line.item_id) is None:
            raise NotFoundError(f"Material {line.item_id} not found")
        lines.append(
            (
                line.item_id,
                line.quantity,
                line.purpose,
                line.remarks if line.remarks is not None else payload.remarks,
            )
        )

    tx_ids = repository.insert_batch_out(
        db,
        lines=lines,
        transaction_date=payload.transaction_date,
        issuer_id=canonical_issuer,
    )
    tx_outs = [tx_service.get_transaction(db, tx_id) for tx_id in tx_ids]
    batch_ref = f"BATCH-{tx_ids[0]:06d}-{tx_ids[-1]:06d}"
    return BatchIssueResponse(
        batch_reference=batch_ref,
        issuer_id=canonical_issuer,
        transaction_date=payload.transaction_date,
        total_lines=len(tx_outs),
        transactions=tx_outs,
    )
