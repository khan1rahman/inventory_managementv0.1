# Electronics Inventory Management System

Phase 01 + FastAPI backend for managing electronics materials, immutable `IN`/`OUT` stock transactions, sequential `DEVICE` products, and Bills of Materials (BOM), backed by persistent SQLite (`data/inventory_manager.db`).

## Prerequisites

- Python 3.12+ (Windows laptop or Raspberry Pi / Linux).

## Native Setup & Run (No Docker Required)

Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python scripts/verify_database.py
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

Linux / Raspberry Pi:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python3 scripts/verify_database.py
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
```

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc
- **Health Check:** http://localhost:8000/health
- **Static OpenAPI Spec in Repo:** `docs/openapi.json` (regenerate with `python scripts/export_openapi.py`)
- **Optional Materials Seeding:** `python scripts/seed_materials.py` (idempotent; initializes `materials` with `minimum_stock=0`, `available_stock=0`, `supplier=NULL`)

## Verify and test

```powershell
python -m unittest discover -s tests -v
python scripts/verify_database.py
```

Tests use isolated temporary databases and never modify `data/inventory_manager.db`.

## Optional Docker (Database Environment)

Run these commands from the project directory.

Windows CMD:

```bat
docker compose build
docker compose up -d
docker compose ps
docker compose stop
docker compose start
docker compose down
```

PowerShell uses the same commands:

```powershell
docker compose build
docker compose up -d
docker compose ps
docker compose stop
docker compose start
docker compose down
```

The service is named `database`; the container is `electronics_inventory_dev` and image is `electronics_inventory`. `docker compose down` removes the container but leaves `data/inventory_manager.db` on the host. Startup runs an idempotent schema initializer and never deletes/replaces an existing database. The host `data/` directory is mounted at `/data`.

## Shell and SQLite CLI

```bat
docker compose exec database sh
docker compose exec database sqlite3 /data/inventory_manager.db
```

In SQLite:

```sql
.tables
.schema
PRAGMA table_info(materials);
PRAGMA foreign_key_list(bom_table);
PRAGMA integrity_check;
PRAGMA foreign_key_check;
```

## Verify and test

Host Python:

```bat
python -m unittest discover -s tests -v
python scripts/verify_database.py
```

Or run the test suite in the container:

```bat
docker compose exec database python -m unittest discover -s tests -v
docker compose exec database python scripts/verify_database.py
```

Tests use temporary databases and do not clean or replace the persistent database. `database/operations.py` includes safe sequential product creation and parameterized stock ledger insertion helpers. Product IDs are generated under `BEGIN IMMEDIATE`; stock is updated by a database trigger in the same transaction as ledger insertion.
