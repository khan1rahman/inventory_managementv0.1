"""Dashboard service."""
import sqlite3

from backend.app.modules.dashboard import repository
from backend.app.modules.dashboard.schemas import (
    DashboardSummaryOut,
    GlobalSearchOut,
    ProductSummaryChip,
    StockMovementChip,
)
from backend.app.modules.materials import service as materials_service
from backend.app.modules.materials.schemas import MaterialOut
from backend.app.modules.products import service as products_service
from backend.app.modules.reports.schemas import MonthlyReportSummaryOut
from backend.app.modules.users import service as users_service


def get_summary(db: sqlite3.Connection, alerts_limit: int = 20) -> DashboardSummaryOut:
    counts = repository.get_counts(db)
    alerts = [MaterialOut(**dict(r)) for r in repository.get_alerts(db, limit=alerts_limit)]
    last_in_row = repository.get_last_transaction(db, "IN")
    last_out_row = repository.get_last_transaction(db, "OUT")
    latest_report_row = repository.get_latest_report(db)
    products = [ProductSummaryChip(**dict(r)) for r in repository.get_product_chips(db)]
    return DashboardSummaryOut(
        **counts,
        alerts=alerts,
        last_in=StockMovementChip(**dict(last_in_row)) if last_in_row is not None else None,
        last_out=StockMovementChip(**dict(last_out_row)) if last_out_row is not None else None,
        products=products,
        latest_report=MonthlyReportSummaryOut(**dict(latest_report_row)) if latest_report_row is not None else None,
    )


def global_search(db: sqlite3.Connection, query: str, limit: int = 20) -> GlobalSearchOut:
    clean = query.strip()
    return GlobalSearchOut(
        query=clean,
        materials=materials_service.list_materials(db, search=clean, limit=limit),
        products=products_service.list_products(db, search=clean, limit=limit),
        users=users_service.list_users(db, search=clean, limit=limit),
    )
