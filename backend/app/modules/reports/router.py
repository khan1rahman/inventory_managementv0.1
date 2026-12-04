"""HTTP router for Page 5 Monthly Report generation, history, export, and deletion."""
import sqlite3
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status

from backend.app.core.database import get_db
from backend.app.core.security import require_auth_when_enabled, require_permission
from backend.app.core.validators import validate_report_month
from backend.app.modules.reports import service
from backend.app.modules.reports.schemas import (
    MonthlyReportDetailOut,
    MonthlyReportGenerateRequest,
    MonthlyReportSummaryOut,
)

router = APIRouter(prefix="/reports/monthly", tags=["Reports"], dependencies=[Depends(require_auth_when_enabled)])


@router.post(
    "/generate",
    response_model=MonthlyReportDetailOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("reports:generate"))],
)
def generate_monthly_report(
    payload: MonthlyReportGenerateRequest, db: sqlite3.Connection = Depends(get_db)
) -> MonthlyReportDetailOut:
    return service.generate_monthly_report(db, payload)


@router.post("/auto-run", response_model=MonthlyReportDetailOut | None)
def trigger_auto_report_check(db: sqlite3.Connection = Depends(get_db)) -> MonthlyReportDetailOut | None:
    return service.ensure_previous_month_auto_report(db)


@router.get("", response_model=list[MonthlyReportSummaryOut])
def list_saved_reports(
    report_month: str | None = Query(default=None, description="Optional MM/YY filter"),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: sqlite3.Connection = Depends(get_db),
) -> list[MonthlyReportSummaryOut]:
    clean_month = validate_report_month(report_month) if report_month is not None else None
    return service.list_saved_reports(db, report_month=clean_month, limit=limit, offset=offset)


@router.get("/{report_id}", response_model=MonthlyReportDetailOut)
def get_saved_report(report_id: int, db: sqlite3.Connection = Depends(get_db)) -> MonthlyReportDetailOut:
    return service.get_saved_report(db, report_id)


@router.get("/{report_id}/export")
def export_saved_report(
    report_id: int,
    format: Literal["json", "csv"] = Query(default="csv"),
    db: sqlite3.Connection = Depends(get_db),
) -> Response:
    if format == "json":
        detail = service.get_saved_report(db, report_id)
        filename = f"monthly_report_{detail.report_month.replace('/', '_')}_{detail.report_id}.json"
        return Response(
            content=detail.model_dump_json(indent=2),
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    filename, csv_text = service.export_saved_report_csv(db, report_id)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete(
    "/{report_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_permission("reports:delete"))],
)
def delete_saved_report(report_id: int, db: sqlite3.Connection = Depends(get_db)) -> Response:
    service.delete_saved_report(db, report_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
