"""Initialize and perform read-only SQLite health checks."""
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database.init_database import DB_PATH, initialize

initialize()
with sqlite3.connect(DB_PATH) as db:
    db.execute("PRAGMA foreign_keys=ON")
    print("database:", DB_PATH)
    print("integrity_check:", db.execute("PRAGMA integrity_check").fetchone()[0])
    print("foreign_key_check:", db.execute("PRAGMA foreign_key_check").fetchall())
    print("tables:", [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")])
