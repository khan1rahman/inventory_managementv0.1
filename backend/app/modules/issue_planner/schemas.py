"""Pydantic schemas for BOM issue preparation and batch OUT commit."""
from pydantic import BaseModel, Field, field_validator

from backend.app.core.validators import normalize_optional_lowercase, require_non_blank, validate_ddmmyy_hhmm
from backend.app.modules.transactions.schemas import TransactionOut


class PrepareFromBomRequest(BaseModel):
    product_id: str = Field(..., examples=["DEVICE01"])
    product_quantity: float = Field(..., gt=0, examples=[5])
    bom_name: str | None = Field(default=None, examples=["bom1"])

    @field_validator("product_id")
    @classmethod
    def check_product_id(cls, v: str) -> str:
        return require_non_blank(v, "product_id")

    @field_validator("bom_name")
    @classmethod
    def check_bom_name(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class PreparedIssueItemOut(BaseModel):
    bom_id: int
    item_id: int
    item_name: str
    item_description: str | None = None
    category: str
    subcategory: str | None
    unit: str
    supplier: str | None = None
    bom_quantity_per_unit: float | None
    required_quantity: float | None
    available_stock: float
    shortage: float | None
    can_issue: bool
    status: str


class PrepareFromBomResponse(BaseModel):
    product_id: str
    product_name: str
    bom_name: str | None = None
    product_quantity: float
    all_ready: bool
    items: list[PreparedIssueItemOut]


class BatchIssueLine(BaseModel):
    item_id: int = Field(..., gt=0)
    quantity: float = Field(..., gt=0)
    purpose: str | None = Field(default=None, examples=["DEVICE01"])
    remarks: str | None = None

    @field_validator("purpose")
    @classmethod
    def check_purpose(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class BatchIssueRequest(BaseModel):
    items: list[BatchIssueLine] = Field(..., min_length=1)
    transaction_date: str = Field(..., examples=["03/12/26 15:30"], description="DD/MM/YY HH:MM (24-hour)")
    issuer_id: str = Field(..., examples=["admin"], description="Username from users table")
    remarks: str | None = Field(default=None, examples=["BOM batch issue DEVICE01 x5"])

    @field_validator("transaction_date")
    @classmethod
    def check_date(cls, v: str) -> str:
        return validate_ddmmyy_hhmm(v)

    @field_validator("issuer_id")
    @classmethod
    def check_issuer(cls, v: str) -> str:
        return require_non_blank(v, "issuer_id").lower()


class BatchIssueResponse(BaseModel):
    batch_reference: str
    issuer_id: str
    transaction_date: str
    total_lines: int
    transactions: list[TransactionOut]
