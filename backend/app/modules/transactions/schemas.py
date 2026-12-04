"""Pydantic schemas for stock transactions."""
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from backend.app.core.validators import normalize_optional_lowercase, require_non_blank, validate_ddmmyy_hhmm


class TransactionCreate(BaseModel):
    item_id: int = Field(..., gt=0, examples=[1])
    transaction_type: Literal["IN", "OUT"] = Field(..., examples=["IN"])
    transaction_date: str = Field(..., examples=["03/12/26 14:30"], description="DD/MM/YY HH:MM (24-hour)")
    issuer_id: str = Field(..., examples=["admin"], description="Username from users table")
    quantity: float = Field(..., gt=0, examples=[10])
    purpose: str | None = Field(default=None, examples=["rnd"])
    remarks: str | None = Field(default=None, examples=["Initial stock"])

    @field_validator("transaction_date")
    @classmethod
    def check_date(cls, v: str) -> str:
        return validate_ddmmyy_hhmm(v)

    @field_validator("issuer_id")
    @classmethod
    def check_issuer(cls, v: str) -> str:
        return require_non_blank(v, "issuer_id").lower()

    @field_validator("purpose")
    @classmethod
    def check_purpose(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class BatchInLine(BaseModel):
    item_id: int = Field(..., gt=0)
    quantity: float = Field(..., gt=0)
    remarks: str | None = None


class BatchInRequest(BaseModel):
    items: list[BatchInLine] = Field(..., min_length=1)
    transaction_date: str = Field(..., examples=["03/12/26 14:30"], description="DD/MM/YY HH:MM (24-hour)")
    issuer_id: str = Field(..., examples=["admin"], description="Username from users table")
    remarks: str | None = Field(default=None, examples=["Bulk material restock"])

    @field_validator("transaction_date")
    @classmethod
    def check_date(cls, v: str) -> str:
        return validate_ddmmyy_hhmm(v)

    @field_validator("issuer_id")
    @classmethod
    def check_issuer(cls, v: str) -> str:
        return require_non_blank(v, "issuer_id").lower()


class TransactionOut(BaseModel):
    transaction_id: int
    item_id: int
    item_name: str
    item_description: str | None = None
    category: str
    subcategory: str | None = None
    unit: str
    supplier: str | None = None
    available_stock: float = 0.0
    transaction_type: Literal["IN", "OUT"]
    transaction_date: str
    issuer_id: str
    quantity: float
    purpose: str | None = None
    remarks: str | None


class TransactionReceiptOut(BaseModel):
    receipt_number: str
    transaction_id: int
    transaction_type: Literal["IN", "OUT"]
    transaction_date: str
    issuer_id: str
    issuer_name: str | None
    item_id: int
    item_name: str
    item_description: str | None = None
    category: str
    subcategory: str | None
    unit: str
    quantity: float
    balance_after: float
    purpose: str | None = None
    remarks: str | None
