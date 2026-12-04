"""Pydantic schemas for materials."""
from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.app.core.validators import normalize_optional_lowercase, require_non_blank


class MaterialCreate(BaseModel):
    item_name: str = Field(..., examples=["esp32-s3-devkitc-1"])
    item_description: str | None = Field(default=None, examples=["dual-core aiot dev board"])
    category: str = Field(..., examples=["microcontrollers"])
    subcategory: str | None = Field(default=None, examples=["esp_dev_boards"])
    unit: str = Field(default="pcs", examples=["pcs"])
    minimum_stock: float = Field(default=0.0, ge=0, examples=[0])
    supplier: str | None = Field(default=None, examples=[None])

    @field_validator("item_name", "category", "unit")
    @classmethod
    def check_required_text(cls, v: str, info) -> str:
        return require_non_blank(v, info.field_name).lower()

    @field_validator("item_description", "subcategory", "supplier")
    @classmethod
    def check_optional_text(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class MaterialUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_name: str | None = None
    item_description: str | None = None
    category: str | None = None
    subcategory: str | None = None
    unit: str | None = None
    minimum_stock: float | None = Field(default=None, ge=0)
    supplier: str | None = None

    @field_validator("item_name", "category", "unit")
    @classmethod
    def check_optional_required_text(cls, v: str | None, info) -> str | None:
        if v is None:
            return None
        return require_non_blank(v, info.field_name).lower()

    @field_validator("item_description", "subcategory", "supplier")
    @classmethod
    def check_optional_text(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class MaterialOut(BaseModel):
    item_id: int
    item_name: str
    item_description: str | None
    category: str
    subcategory: str | None
    unit: str
    minimum_stock: float
    available_stock: float
    supplier: str | None


class CategorySummary(BaseModel):
    category: str
    subcategories: list[str]
    item_count: int


class MaterialAlertsOut(BaseModel):
    total_materials: int
    low_stock_count: int
    zero_stock_count: int
    low_stock_items: list[MaterialOut]
