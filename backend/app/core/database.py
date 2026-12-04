"""Database initialization and per-request SQLite connection dependency."""
import sqlite3
import sys
from collections.abc import Iterator
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database.init_database import get_db_path, initialize


def ensure_database_initialized() -> Path:
    """Idempotently initialize the configured SQLite database."""
    return initialize(get_db_path())


def get_db() -> Iterator[sqlite3.Connection]:
    """Yield a per-request SQLite connection with foreign keys and Row factory enabled."""
    db = sqlite3.connect(str(get_db_path()), timeout=30, check_same_thread=False)
    db.execute("PRAGMA foreign_keys=ON")
    db.execute("PRAGMA busy_timeout=30000")
    db.row_factory = sqlite3.Row
    try:
        yield db
    finally:
        db.close()
