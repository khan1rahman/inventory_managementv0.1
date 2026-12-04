"""Pydantic schemas for dashboard chips, alerts, and global search."""
from pydantic import BaseModel

from backend.app.modules.materials.schemas import MaterialOut
from backend.app.modules.products.schemas import ProductOut
from backend.app.modules.reports.schemas import MonthlyReportSummaryOut
from backend.app.modules.users.schemas import UserOut


class StockMovementChip(BaseModel):
    transaction_id: int
    item_id: int
    item_name: str
    item_description: str | None = None
    unit: str
    supplier: str | None = None
    transaction_type: str
    transaction_date: str
    issuer_id: str
    quantity: float
    purpose: str | None = None
    remarks: str | None


class ProductSummaryChip(BaseModel):
    product_id: str
    product_name: str
    product_description: str | None
    bom_items_count: int


class DashboardSummaryOut(BaseModel):
    total_materials: int
    low_stock_count: int
    zero_stock_count: int
    in_stock_count: int
    total_products: int
    total_bom_rows: int
    total_users: int
    alerts: list[MaterialOut]
    last_in: StockMovementChip | None
    last_out: StockMovementChip | None
    products: list[ProductSummaryChip]
    latest_report: MonthlyReportSummaryOut | None = None


class GlobalSearchOut(BaseModel):
    query: str
    materials: list[MaterialOut]
    products: list[ProductOut]
    users: list[UserOut]
