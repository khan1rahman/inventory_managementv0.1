"""Business logic for generating, saving, auto-scheduling, and exporting monthly reports."""
import csv
import io
import json
import sqlite3
from datetime import datetime, timezone

from backend.app.core.exceptions import NotFoundError
from backend.app.modules.reports import repository
from backend.app.modules.reports.schemas import (
    MaterialMonthlyRow,
    MonthlyReportDetailOut,
    MonthlyReportGenerateRequest,
    MonthlyReportPayload,
    MonthlyReportSummaryOut,
    UserMonthlySummary,
)


def previous_month_mmyy(reference_dt: datetime | None = None) -> str:
    """Return previous calendar month formatted as MM/YY."""
    dt = reference_dt or datetime.now()
    if dt.month == 1:
        prev_month, prev_year = 12, dt.year - 1
    else:
        prev_month, prev_year = dt.month - 1, dt.year
    return f"{prev_month:02d}/{prev_year % 100:02d}"


def _build_report_payload(db: sqlite3.Connection, report_month: str) -> MonthlyReportPayload:
    mat_rows = repository.aggregate_material_movements(db, report_month)
    user_rows = repository.aggregate_user_movements(db, report_month)

    materials: list[MaterialMonthlyRow] = []
    total_in_tx = 0
    total_out_tx = 0
    total_in_qty = 0.0
    total_out_qty = 0.0
    low_stock_count = 0
    out_of_stock_count = 0

    for row in mat_rows:
        in_c = int(row["in_count"])
        out_c = int(row["out_count"])
        t_in = float(row["total_in"])
        t_out = float(row["total_out"])
        curr = float(row["current_stock"])
        min_s = float(row["minimum_stock"])
        is_low = curr <= min_s
        is_oos = curr <= 0
        if is_low:
            low_stock_count += 1
        if is_oos:
            out_of_stock_count += 1
        total_in_tx += in_c
        total_out_tx += out_c
        total_in_qty += t_in
        total_out_qty += t_out
        materials.append(
            MaterialMonthlyRow(
                item_id=row["item_id"],
                item_name=row["item_name"],
                item_description=row["item_description"],
                category=row["category"],
                subcategory=row["subcategory"],
                unit=row["unit"],
                in_count=in_c,
                out_count=out_c,
                total_transactions=in_c + out_c,
                total_in=t_in,
                total_out=t_out,
                net_change=round(t_in - t_out, 6),
                current_stock=curr,
                minimum_stock=min_s,
                low_stock=is_low,
                out_of_stock=is_oos,
            )
        )

    by_user = [UserMonthlySummary(**dict(r)) for r in user_rows]
    return MonthlyReportPayload(
        report_month=report_month,
        total_in_transactions=total_in_tx,
        total_out_transactions=total_out_tx,
        total_in_quantity=round(total_in_qty, 6),
        total_out_quantity=round(total_out_qty, 6),
        low_stock_items_count=low_stock_count,
        out_of_stock_items_count=out_of_stock_count,
        materials=materials,
        by_user=by_user,
    )


def ensure_previous_month_auto_report(
    db: sqlite3.Connection, reference_dt: datetime | None = None
) -> MonthlyReportDetailOut | None:
    """Idempotently auto-generate and save the previous month's report (triggered on 1st of month / startup)."""
    prev_mmyy = previous_month_mmyy(reference_dt)
    if repository.has_auto_report_for_month(db, prev_mmyy):
        return None
    req = MonthlyReportGenerateRequest(
        report_month=prev_mmyy,
        generated_by="system",
        save=True,
        remarks="auto-generated on 1st of month",
    )
    return generate_monthly_report(db, req)


def generate_monthly_report(
    db: sqlite3.Connection, payload: MonthlyReportGenerateRequest
) -> MonthlyReportDetailOut:
    report_payload = _build_report_payload(db, payload.report_month)
    if payload.save:
        report_id = repository.insert_saved_report(
            db,
            report_month=payload.report_month,
            generated_by=payload.generated_by,
            report_data_json=report_payload.model_dump_json(),
            remarks=payload.remarks,
        )
        return get_saved_report(db, report_id)
    now_stamp = datetime.now(timezone.utc).strftime("%d/%m/%y %H:%M")
    return MonthlyReportDetailOut(
        report_id=None,
        report_month=payload.report_month,
        generated_on=now_stamp,
        generated_by=payload.generated_by,
        remarks=payload.remarks,
        report_data=report_payload,
    )


def list_saved_reports(
    db: sqlite3.Connection,
    report_month: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[MonthlyReportSummaryOut]:
    rows = repository.list_saved_reports(db, report_month=report_month, limit=limit, offset=offset)
    return [MonthlyReportSummaryOut(**dict(r)) for r in rows]


def get_saved_report(db: sqlite3.Connection, report_id: int) -> MonthlyReportDetailOut:
    row = repository.get_saved_report(db, report_id)
    if row is None:
        raise NotFoundError("Monthly report not found")
    parsed = MonthlyReportPayload(**json.loads(row["report_data"]))
    return MonthlyReportDetailOut(
        report_id=row["report_id"],
        report_month=row["report_month"],
        generated_on=row["generated_on"],
        generated_by=row["generated_by"],
        remarks=row["remarks"],
        report_data=parsed,
    )


def export_saved_report_csv(db: sqlite3.Connection, report_id: int) -> tuple[str, str]:
    detail = get_saved_report(db, report_id)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "item_id",
            "item_name",
            "item_description",
            "category",
            "subcategory",
            "unit",
            "in_count",
            "out_count",
            "total_transactions",
            "total_in",
            "total_out",
            "net_change",
            "current_stock",
            "minimum_stock",
            "low_stock",
            "out_of_stock",
        ]
    )
    for row in detail.report_data.materials:
        writer.writerow(
            [
                row.item_id,
                row.item_name,
                row.item_description or "",
                row.category,
                row.subcategory or "",
                row.unit,
                row.in_count,
                row.out_count,
                row.total_transactions or (row.in_count + row.out_count),
                row.total_in,
                row.total_out,
                row.net_change,
                row.current_stock,
                row.minimum_stock,
                row.low_stock,
                row.out_of_stock or (row.current_stock <= 0),
            ]
        )
    filename = f"monthly_report_{detail.report_month.replace('/', '_')}_{detail.report_id}.csv"
    return filename, buf.getvalue()


def delete_saved_report(db: sqlite3.Connection, report_id: int) -> None:
    if repository.get_saved_report(db, report_id) is None:
        raise NotFoundError("Monthly report not found")
    repository.delete_saved_report(db, report_id)
