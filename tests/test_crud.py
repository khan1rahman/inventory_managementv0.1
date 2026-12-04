"""CRUD and master-data regression checks; run with unittest discovery."""
from test_database import InventoryDatabaseTests


class CrudTests(InventoryDatabaseTests):
    """Reuse isolated DB setup and validate material and BOM CRUD paths."""

