"""Small parameterized database operations used by QA and future backend code."""
import hashlib
import hmac
import os
import re
import sqlite3
from datetime import datetime

TRANSACTION_DATE_PATTERN = re.compile(
    r"[0-9]{2}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}"
)


def hash_password(password: str, salt: bytes | None = None) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256."""
    if not isinstance(password, str) or not password:
        raise ValueError("password must be a non-empty string")
    used_salt = salt if salt is not None else os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), used_salt, 100_000)
    return f"pbkdf2_sha256${used_salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash."""
    if not isinstance(password, str) or not isinstance(stored_hash, str):
        return False
    parts = stored_hash.split("$")
    if len(parts) != 3 or parts[0] != "pbkdf2_sha256":
        return False
    try:
        salt = bytes.fromhex(parts[1])
        expected = bytes.fromhex(parts[2])
    except ValueError:
        return False
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 100_000)
    return hmac.compare_digest(candidate, expected)


def connect(path: str) -> sqlite3.Connection:
    db = sqlite3.connect(path, timeout=30)
    db.execute("PRAGMA foreign_keys=ON")
    db.execute("PRAGMA busy_timeout=30000")
    return db


def create_product(db: sqlite3.Connection, name: str, description: str | None = None) -> str:
    """Generate the next sequential DEVICE ID while holding a write transaction."""
    if not isinstance(name, str) or not name.strip():
        raise ValueError("product_name is required")
    clean_name = name.strip().lower()
    clean_desc = description.lower() if isinstance(description, str) else description
    with db:
        db.execute("BEGIN IMMEDIATE")
        highest = db.execute(
            "SELECT COALESCE(MAX(CAST(substr(product_id, 7) AS INTEGER)), 0) "
            "FROM products WHERE product_id GLOB 'DEVICE[0-9]*' "
            "AND substr(product_id, 7) NOT GLOB '*[^0-9]*'"
        ).fetchone()[0]
        product_id = f"DEVICE{highest + 1:02d}"
        db.execute("INSERT INTO products(product_id, product_name, product_description) VALUES (?, ?, ?)",
                   (product_id, clean_name, clean_desc))
    return product_id


def validate_transaction_date(transaction_date: str) -> str:
    """Validate that transaction_date is a real timestamp in DD/MM/YY HH:MM (24-hour) format."""
    if not isinstance(transaction_date, str) or not TRANSACTION_DATE_PATTERN.fullmatch(transaction_date):
        raise ValueError("transaction_date must be in DD/MM/YY HH:MM format")
    try:
        datetime.strptime(transaction_date, "%d/%m/%y %H:%M")
    except ValueError as exc:
        raise ValueError("transaction_date is not a valid calendar date/time") from exc
    return transaction_date


def record_stock(db: sqlite3.Connection, item_id: int, transaction_type: str,
                 quantity: float, transaction_date: str, issuer_id: str,
                 remarks: str | None = None, purpose: str | None = None) -> int:
    """Atomically append a stock ledger row with a caller-supplied timestamp and compulsory issuer_id."""
    if transaction_type not in ("IN", "OUT"):
        raise ValueError("transaction_type must be 'IN' or 'OUT'")
    if not isinstance(issuer_id, str) or not issuer_id.strip():
        raise ValueError("issuer_id is required")
    validated_date = validate_transaction_date(transaction_date)
    clean_purpose = purpose.strip().lower() if isinstance(purpose, str) and purpose.strip() else None
    with db:
        cursor = db.execute(
            "INSERT INTO transaction_table(item_id, transaction_type, transaction_date, issuer_id, quantity, purpose, remarks) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (item_id, transaction_type, validated_date, issuer_id.strip(), quantity, clean_purpose, remarks),
        )
    return cursor.lastrowid
