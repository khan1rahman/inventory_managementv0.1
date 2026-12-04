"""Pydantic schemas for products."""
from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.app.core.validators import normalize_optional_lowercase, require_non_blank


class ProductCreate(BaseModel):
    product_name: str = Field(..., examples=["smart relay node"])
    product_description: str | None = Field(default=None, examples=["wifi 4-channel controller"])

    @field_validator("product_name")
    @classmethod
    def check_name(cls, v: str) -> str:
        return require_non_blank(v, "product_name").lower()

    @field_validator("product_description")
    @classmethod
    def check_desc(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class ProductUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_name: str | None = None
    product_description: str | None = None

    @field_validator("product_name")
    @classmethod
    def check_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return require_non_blank(v, "product_name").lower()

    @field_validator("product_description")
    @classmethod
    def check_desc(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)


class ProductOut(BaseModel):
    product_id: str
    product_name: str
    product_description: str | None
    bom_items_count: int = 0
