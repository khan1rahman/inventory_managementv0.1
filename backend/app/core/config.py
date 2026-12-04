"""Application settings resolved dynamically from environment variables."""
import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    app_title: str = "Electronics Inventory Management System API"
    app_version: str = "0.2.0"
    api_v1_prefix: str = "/api/v1"
    auth_enabled: bool = False
    token_secret: str = "dev-inventory-secret-change-in-prod"
    token_ttl_seconds: int = 86400
    cors_origins: tuple[str, ...] = ("http://localhost:3000", "http://127.0.0.1:3000")


def get_settings() -> Settings:
    raw_origins = os.environ.get("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    origins = tuple(o.strip() for o in raw_origins.split(",") if o.strip())
    auth_enabled = os.environ.get("INVENTORY_AUTH_ENABLED", "false").strip().lower() in ("1", "true", "yes")
    secret = os.environ.get("INVENTORY_TOKEN_SECRET", "dev-inventory-secret-change-in-prod")
    ttl = int(os.environ.get("INVENTORY_TOKEN_TTL_SECONDS", "86400"))
    return Settings(
        auth_enabled=auth_enabled,
        token_secret=secret,
        token_ttl_seconds=ttl,
        cors_origins=origins,
    )
