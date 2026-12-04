"""Pydantic schemas for multi-BOM management."""
from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.app.core.validators import normalize_optional_lowercase, require_non_blank


class BomCreate(BaseModel):
    product_id: str = Field(..., examples=["DEVICE01"])
    bom_name: str = Field(default="bom1", examples=["bom1"])
    item_id: int = Field(..., gt=0, examples=[1])
    item_quantity: float | None = Field(default=None, gt=0, examples=[2])
    created_by: str | None = Field(default=None, examples=["admin"])

    @field_validator("product_id")
    @classmethod
    def check_product_id(cls, v: str) -> str:
        return require_non_blank(v, "product_id")

    @field_validator("bom_name")
    @classmethod
    def check_bom_name(cls, v: str) -> str:
        return require_non_blank(v, "bom_name").lower()

    @field_validator("created_by")
    @classmethod
    def check_created_by(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class BomBatchLine(BaseModel):
    item_id: int = Field(..., gt=0, examples=[1])
    item_quantity: float = Field(..., gt=0, examples=[2])


class BomBatchCreate(BaseModel):
    product_id: str = Field(..., examples=["DEVICE01"])
    bom_name: str = Field(default="bom1", examples=["bom1"])
    created_by: str | None = Field(default=None, examples=["admin"])
    items: list[BomBatchLine] = Field(..., min_length=1)

    @field_validator("product_id")
    @classmethod
    def check_product_id(cls, v: str) -> str:
        return require_non_blank(v, "product_id")

    @field_validator("bom_name")
    @classmethod
    def check_bom_name(cls, v: str) -> str:
        return require_non_blank(v, "bom_name").lower()

    @field_validator("created_by")
    @classmethod
    def check_created_by(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class BomUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    bom_name: str | None = None
    item_id: int | None = Field(default=None, gt=0)
    item_quantity: float | None = Field(default=None, gt=0)

    @field_validator("bom_name")
    @classmethod
    def check_bom_name(cls, v: str | None) -> str | None:
        return None if v is None else require_non_blank(v, "bom_name").lower()


class BomOut(BaseModel):
    bom_id: int
    product_id: str
    bom_name: str
    product_name: str | None
    product_description: str | None
    item_id: int
    item_name: str | None
    item_description: str | None
    category: str | None = None
    subcategory: str | None = None
    unit: str | None = None
    available_stock: float = 0.0
    supplier: str | None
    item_quantity: float | None
    created_by: str
    created_on: str
    last_updated_on: str


class BomGroupSummary(BaseModel):
    product_id: str
    product_name: str | None
    product_description: str | None
    bom_name: str
    created_by: str
    item_count: int
    created_on: str
    last_updated_on: str
