"""Pydantic schemas for users (issuers)."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.app.core.security import validate_permissions_list
from backend.app.core.validators import normalize_optional_lowercase, require_non_blank


class UserCreate(BaseModel):
    username: str = Field(..., examples=["emp01"])
    full_name: str | None = Field(default=None, examples=["rahul sharma"])
    password: str = Field(..., min_length=4, examples=["pass1234"])
    role: Literal["admin", "user"] = Field(default="user")
    permissions: list[str] = Field(default_factory=list, examples=[["stock:out"]])
    is_active: bool = Field(default=True)

    @field_validator("username")
    @classmethod
    def check_username(cls, v: str) -> str:
        return require_non_blank(v, "username").lower()

    @field_validator("full_name")
    @classmethod
    def check_full_name(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)

    @field_validator("permissions")
    @classmethod
    def check_permissions(cls, v: list[str]) -> list[str]:
        return validate_permissions_list(v)


class UserUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str | None = None
    password: str | None = Field(default=None, min_length=4)
    role: Literal["admin", "user"] | None = None
    permissions: list[str] | None = None
    is_active: bool | None = None

    @field_validator("full_name")
    @classmethod
    def check_full_name(cls, v: str | None) -> str | None:
        return normalize_optional_lowercase(v)

    @field_validator("permissions")
    @classmethod
    def check_permissions(cls, v: list[str] | None) -> list[str] | None:
        return None if v is None else validate_permissions_list(v)


class UserOut(BaseModel):
    user_id: int
    username: str
    full_name: str | None
    role: Literal["admin", "user"]
    permissions: list[str] = Field(default_factory=list)
    is_active: bool
    created_on: str


class PermissionCatalogItem(BaseModel):
    key: str
    module: str
    label: str
