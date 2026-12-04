"""Stateless HMAC-SHA256 bearer tokens, optional auth dependency, and RBAC helpers."""
import base64
import hashlib
import hmac
import json
import sqlite3
import time

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.app.core.config import get_settings
from backend.app.core.database import get_db
from backend.app.core.exceptions import ForbiddenError, UnauthorizedError

_bearer = HTTPBearer(auto_error=False)

PERMISSION_CATALOG: tuple[dict[str, str], ...] = (
    {"key": "materials:create", "module": "Inventory Master", "label": "Add New Material"},
    {"key": "materials:update", "module": "Inventory Master", "label": "Edit Material Details"},
    {"key": "stock:in", "module": "Inventory Master", "label": "Record Stock IN / Update Materials"},
    {"key": "stock:out", "module": "Material Issue Out", "label": "Issue Material OUT & Batch BOM Issue"},
    {"key": "products:create", "module": "Products & BOMs", "label": "Create New Product"},
    {"key": "products:update", "module": "Products & BOMs", "label": "Edit Product Details"},
    {"key": "products:delete", "module": "Products & BOMs", "label": "Delete Unlinked Product"},
    {"key": "bom:create", "module": "Products & BOMs", "label": "Create BOM"},
    {"key": "bom:update", "module": "Products & BOMs", "label": "Update BOM"},
    {"key": "bom:delete", "module": "Products & BOMs", "label": "Delete BOM"},
    {"key": "reports:generate", "module": "Monthly Reports", "label": "Generate & Save Monthly Report"},
    {"key": "reports:delete", "module": "Monthly Reports", "label": "Delete Saved Monthly Report"},
)

ALL_PERMISSIONS: tuple[str, ...] = tuple(item["key"] for item in PERMISSION_CATALOG)
_VALID_PERM_SET = frozenset(ALL_PERMISSIONS)


def parse_permissions(raw: object, role: str = "user") -> list[str]:
    """Decode stored permission JSON into a clean sorted list of valid permission keys."""
    if role == "admin":
        return list(ALL_PERMISSIONS)
    if raw is None:
        return []
    items: object = raw
    if isinstance(raw, str):
        try:
            items = json.loads(raw)
        except Exception:
            return []
    if not isinstance(items, (list, tuple, set)):
        return []
    if "*" in items:
        return list(ALL_PERMISSIONS)
    seen: list[str] = []
    for entry in items:
        if isinstance(entry, str) and entry in _VALID_PERM_SET and entry not in seen:
            seen.append(entry)
    return seen


def validate_permissions_list(perms: list[str]) -> list[str]:
    """Validate and deduplicate caller-supplied permission keys."""
    cleaned: list[str] = []
    for p in perms:
        key = p.strip().lower()
        if key == "*":
            return list(ALL_PERMISSIONS)
        if key not in _VALID_PERM_SET:
            raise ValueError(f"Unknown permission '{p}'")
        if key not in cleaned:
            cleaned.append(key)
    return cleaned


def create_access_token(user_id: int, username: str, role: str) -> str:
    settings = get_settings()
    payload = {
        "uid": user_id,
        "sub": username,
        "role": role,
        "exp": int(time.time()) + settings.token_ttl_seconds,
    }
    raw = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8")).decode("ascii")
    sig = hmac.new(settings.token_secret.encode("utf-8"), raw.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def decode_access_token(token: str) -> dict[str, object]:
    settings = get_settings()
    try:
        raw, sig = token.split(".", 1)
    except ValueError as exc:
        raise UnauthorizedError("Invalid authentication token") from exc
    expected = hmac.new(settings.token_secret.encode("utf-8"), raw.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        raise UnauthorizedError("Invalid authentication token")
    try:
        payload = json.loads(base64.urlsafe_b64decode(raw.encode("ascii")).decode("utf-8"))
    except Exception as exc:
        raise UnauthorizedError("Malformed authentication token") from exc
    if int(payload.get("exp", 0)) < int(time.time()):
        raise UnauthorizedError("Authentication token expired")
    return payload


def get_current_user_optional(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: sqlite3.Connection = Depends(get_db),
) -> dict[str, object] | None:
    settings = get_settings()
    if creds is None:
        if settings.auth_enabled:
            raise UnauthorizedError("Authentication required")
        return None
    payload = decode_access_token(creds.credentials)
    row = db.execute(
        "SELECT user_id, username, full_name, role, permissions, is_active, created_on FROM users WHERE user_id = ?",
        (payload.get("uid"),),
    ).fetchone()
    if row is None or not row["is_active"]:
        raise UnauthorizedError("User account is inactive or missing")
    data = dict(row)
    data["permissions"] = parse_permissions(data.get("permissions"), str(data["role"]))
    return data


def require_auth_when_enabled(
    user: dict[str, object] | None = Depends(get_current_user_optional),
) -> dict[str, object] | None:
    return user


def user_has_permission(user: dict[str, object] | None, perm_key: str) -> bool:
    """Return True if unauthenticated open mode applies, user is admin, or permission is granted."""
    if user is None:
        return True
    if user.get("role") == "admin":
        return True
    perms = user.get("permissions") or []
    return isinstance(perms, list) and perm_key in perms


def assert_permission(user: dict[str, object] | None, perm_key: str) -> None:
    if not user_has_permission(user, perm_key):
        raise ForbiddenError(f"Permission '{perm_key}' is required for this action")


def require_admin_actor(
    user: dict[str, object] | None = Depends(get_current_user_optional),
) -> dict[str, object] | None:
    if user is not None and user.get("role") != "admin":
        raise ForbiddenError("Only admin can perform this action")
    return user


def require_permission(perm_key: str):
    def _dep(user: dict[str, object] | None = Depends(get_current_user_optional)) -> dict[str, object] | None:
        assert_permission(user, perm_key)
        return user

    return _dep
