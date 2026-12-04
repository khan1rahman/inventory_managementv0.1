"""Shared validation and SQL helper expressions."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database.operations import validate_transaction_date

REPORT_MONTH_PATTERN = re.compile(r"(0[1-9]|1[0-2])/[0-9]{2}")

CHRONO_DATE_SQL = (
    "(CASE WHEN CAST(substr(transaction_date, 7, 2) AS INTEGER) >= 69 THEN '19' ELSE '20' END) "
    "|| substr(transaction_date, 7, 2) || '-' || substr(transaction_date, 4, 2) || '-' "
    "|| substr(transaction_date, 1, 2) || ' ' || substr(transaction_date, 10, 5)"
)


def require_non_blank(value: str, field_name: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field_name} must not be blank")
    return value.strip()


def normalize_optional_lowercase(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped.lower() if stripped else None


def validate_report_month(value: str) -> str:
    if not isinstance(value, str) or not REPORT_MONTH_PATTERN.fullmatch(value.strip()):
        raise ValueError("report_month must be in MM/YY format (01/00 to 12/99)")
    return value.strip()


def validate_ddmmyy_hhmm(value: str) -> str:
    return validate_transaction_date(value)
