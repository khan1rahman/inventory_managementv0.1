"""Pydantic schemas for monthly stock reports."""
from pydantic import BaseModel, Field, field_validator

from backend.app.core.validators import require_non_blank, validate_report_month


class MonthlyReportGenerateRequest(BaseModel):
    report_month: str = Field(..., examples=["12/26"], description="Month in MM/YY format")
    generated_by: str = Field(default="admin", examples=["admin"])
    save: bool = Field(default=True, description="Persist generated report snapshot in monthly_reports")
    remarks: str | None = Field(default=None, examples=["December stock audit"])

    @field_validator("report_month")
    @classmethod
    def check_month(cls, v: str) -> str:
        return validate_report_month(v)

    @field_validator("generated_by")
    @classmethod
    def check_actor(cls, v: str) -> str:
        return require_non_blank(v, "generated_by").lower()


class MaterialMonthlyRow(BaseModel):
    item_id: int
    item_name: str
    item_description: str | None = None
    category: str
    subcategory: str | None
    unit: str
    in_count: int
    out_count: int
    total_transactions: int = 0
    total_in: float
    total_out: float
    net_change: float
    current_stock: float
    minimum_stock: float
    low_stock: bool
    out_of_stock: bool = False


class UserMonthlySummary(BaseModel):
    issuer_id: str
    in_count: int
    out_count: int
    total_in_qty: float
    total_out_qty: float


class MonthlyReportPayload(BaseModel):
    report_month: str
    total_in_transactions: int
    total_out_transactions: int
    total_in_quantity: float
    total_out_quantity: float
    low_stock_items_count: int
    out_of_stock_items_count: int = 0
    materials: list[MaterialMonthlyRow]
    by_user: list[UserMonthlySummary]


class MonthlyReportSummaryOut(BaseModel):
    report_id: int
    report_month: str
    generated_on: str
    generated_by: str
    remarks: str | None


class MonthlyReportDetailOut(BaseModel):
    report_id: int | None
    report_month: str
    generated_on: str
    generated_by: str
    remarks: str | None
    report_data: MonthlyReportPayload
