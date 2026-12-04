"""Pydantic schemas for authentication."""
from pydantic import BaseModel, Field

from backend.app.modules.users.schemas import UserOut


class LoginRequest(BaseModel):
    username: str = Field(..., examples=["admin"])
    password: str = Field(..., examples=["admin123"])


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    auth_enforced: bool
    user: UserOut


class AuthStatusOut(BaseModel):
    auth_enforced: bool
    user: UserOut | None
