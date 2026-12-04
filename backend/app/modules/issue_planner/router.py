"""HTTP router for Page 3 BOM-based Material Issue Out planner & batch commit."""
import sqlite3

from fastapi import APIRouter, Depends, status

from backend.app.core.database import get_db
from backend.app.core.security import require_auth_when_enabled, require_permission
from backend.app.modules.issue_planner import service
from backend.app.modules.issue_planner.schemas import (
    BatchIssueRequest,
    BatchIssueResponse,
    PrepareFromBomRequest,
    PrepareFromBomResponse,
)

router = APIRouter(prefix="/issue-planner", tags=["Issue Planner"], dependencies=[Depends(require_auth_when_enabled)])


@router.post("/prepare-from-bom", response_model=PrepareFromBomResponse)
def prepare_from_bom(
    payload: PrepareFromBomRequest, db: sqlite3.Connection = Depends(get_db)
) -> PrepareFromBomResponse:
    return service.prepare_from_bom(db, payload)


@router.post(
    "/commit",
    response_model=BatchIssueResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("stock:out"))],
)
def commit_batch_issue(
    payload: BatchIssueRequest, db: sqlite3.Connection = Depends(get_db)
) -> BatchIssueResponse:
    return service.commit_batch_issue(db, payload)
