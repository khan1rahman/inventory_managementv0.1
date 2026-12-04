"""Independent integration checks against a disposable temporary database."""
import contextlib
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database.init_database import initialize
from database.operations import create_product, hash_password, record_stock, verify_password
SCHEMA = (ROOT / "database" / "schema.sql").read_text(encoding="utf-8")


class InventoryDatabaseTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "inventory_manager.db"
        self.db = sqlite3.connect(self.path, timeout=5)
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript(SCHEMA)

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def rejects(self, sql, args=()):
        with self.assertRaises(sqlite3.IntegrityError):
            with self.db:
                self.db.execute(sql, args)

    def test_schema_and_material_crud(self):
        expected = {"materials", "transaction_table", "products", "bom_table", "users", "monthly_reports"}
        names = {r[0] for r in self.db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")}
        self.assertEqual(names, expected)
        with self.db:
            self.db.execute("INSERT INTO materials(item_name,category,unit) VALUES ('ESP32','Controller','each')")
        item = self.db.execute("SELECT item_id, item_name, category FROM materials WHERE item_name=?", ("esp32",)).fetchone()
        self.assertEqual(item[1:], ("esp32", "controller"))
        with self.db:
            self.db.execute("UPDATE materials SET item_description=?,supplier=? WHERE item_id=?", ("MCU", "Vendor", item[0]))
        self.assertEqual(self.db.execute("SELECT item_description,supplier FROM materials WHERE item_id=?", (item[0],)).fetchone(), ("mcu", "vendor"))
        self.rejects("INSERT INTO materials(item_name,category,unit) VALUES ('esp32','controller','each')")
        self.rejects("INSERT INTO materials(item_name,category,unit) VALUES ('Esp32','CONTROLLER','each')")
        with self.db:
            self.db.execute("INSERT INTO materials(item_name,category,subcategory,unit) VALUES ('ESP32','Controller','dev','each')")
        self.rejects("INSERT INTO materials(item_name,category,subcategory,unit) VALUES ('esp32','controller','DEV','each')")
        with self.db:
            self.db.execute("INSERT INTO materials(item_name,category,unit) VALUES ('Relay','Switching','each')")
        second = self.db.execute("SELECT max(item_id) FROM materials").fetchone()[0]
        self.rejects("DELETE FROM materials WHERE item_id=?", (second,))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM materials WHERE item_id=?", (second,)).fetchone()[0], 1)
        with self.db:
            self.db.execute("INSERT INTO materials(item_name,category,unit) VALUES ('PCB','Board','each')")
        self.assertGreater(self.db.execute("SELECT max(item_id) FROM materials").fetchone()[0], second)
        self.rejects("INSERT INTO materials(item_name,category,unit,minimum_stock) VALUES ('bad','x','x',-1)")

    def test_transactions_and_balance(self):
        item = self.db.execute("INSERT INTO materials(item_name,category,unit) VALUES ('Part','x','each') RETURNING item_id").fetchone()[0]
        def tx(kind, qty, target=item, issuer="EMP-01"):
            with self.db:
                self.db.execute(
                    "INSERT INTO transaction_table(item_id,transaction_type,transaction_date,issuer_id,quantity) "
                    "VALUES (?, ?, '03/12/26 13:30', ?, ?)",
                    (target, kind, issuer, qty),
                )
        tx("IN", 100); self.assertEqual(self.balance(item), 100)
        tx("OUT", 20); self.assertEqual(self.balance(item), 80)
        tx("IN", 50); self.assertEqual(self.balance(item), 130)
        tx("OUT", 10); self.assertEqual(self.balance(item), 120)
        before = self.balance(item)
        for kind, qty, target, issuer in [
            ("OUT", 121, item, "EMP-01"),
            ("IN", 0, item, "EMP-01"),
            ("IN", -1, item, "EMP-01"),
            ("BAD", 3, item, "EMP-01"),
            ("in", 3, item, "EMP-01"),
            ("out", 3, item, "EMP-01"),
            ("IN", 1, 99999, "EMP-01"),
            ("IN", 1, item, ""),
            ("IN", 1, item, "   "),
            ("IN", 1, item, None),
        ]:
            self.rejects(
                "INSERT INTO transaction_table(item_id,transaction_type,transaction_date,issuer_id,quantity) "
                "VALUES (?, ?, '03/12/26 13:30', ?, ?)",
                (target, kind, issuer, qty),
            )
            self.assertEqual(self.balance(item), before)
        self.rejects("UPDATE materials SET available_stock=500 WHERE item_id=?", (item,))

    def test_manual_transaction_date_validation(self):
        item = self.db.execute(
            "INSERT INTO materials(item_name,category,unit) VALUES ('Sensor','Analog','each') RETURNING item_id"
        ).fetchone()[0]

        # Automatic timestamp generation is removed and issuer_id is compulsory.
        with self.assertRaises(TypeError):
            record_stock(self.db, item, "IN", 10)
        with self.assertRaises(TypeError):
            record_stock(self.db, item, "IN", 10, "03/12/26 13:30")

        # Lowercase transaction_type and missing/blank issuer_id are rejected.
        for bad_type in ("in", "out", "ADJUST"):
            with self.assertRaises(ValueError):
                record_stock(self.db, item, bad_type, 5, "03/12/26 13:30", "EMP-01")
        for bad_issuer in ("", "   ", None):
            with self.assertRaises(ValueError):
                record_stock(self.db, item, "IN", 5, "03/12/26 13:30", bad_issuer)

        # Valid DD/MM/YY HH:MM (24-hour) timestamps, including historical/leap dates, are accepted verbatim.
        valid_dates = [
            "31/12/99 23:59",
            "29/02/24 08:15",
            "03/12/26 00:00",
        ]
        for idx, stamp in enumerate(valid_dates, start=1):
            tx_id = record_stock(self.db, item, "IN", 5, stamp, issuer_id="qa", remarks=f"batch-{idx}")
            stored = self.db.execute(
                "SELECT transaction_date FROM transaction_table WHERE transaction_id=?", (tx_id,)
            ).fetchone()[0]
            self.assertEqual(stored, stamp)
        self.assertEqual(self.balance(item), 15)

        # Invalid formats and invalid calendar/clock values are rejected by record_stock and SQLite.
        invalid_dates = [
            "2026-12-03 10:00:00",
            "03/12/2026 10:00",
            "03/12/26 10:00:00",
            "03-12-26 10:00",
            "3/12/26 10:00",
            "03/12/26 9:00",
            "03/12/26",
            "03/12/26 10:00 ",
            "29/02/25 12:00",
            "30/02/26 12:00",
            "31/04/26 12:00",
            "01/13/26 12:00",
            "03/12/26 24:00",
            "03/12/26 23:60",
            "",
            None,
            123456,
        ]
        for bad_date in invalid_dates:
            with self.assertRaises(ValueError):
                record_stock(self.db, item, "IN", 1, bad_date, "qa")
            if bad_date is not None:
                self.rejects(
                    "INSERT INTO transaction_table(item_id,transaction_type,transaction_date,issuer_id,quantity) "
                    "VALUES (?, 'IN', ?, 'qa', 1)",
                    (item, bad_date),
                )
        self.assertEqual(self.balance(item), 15)

        # Applying schema.sql idempotently to a pre-existing DB without the CHECK enforces via trigger.
        legacy_path = self.path.with_name("legacy.db")
        with contextlib.closing(sqlite3.connect(legacy_path)) as legacy_db:
            with legacy_db:
                legacy_db.execute("PRAGMA foreign_keys=ON")
                legacy_db.executescript(
                    """
                    CREATE TABLE materials (
                        item_id INTEGER PRIMARY KEY AUTOINCREMENT,
                        item_name TEXT NOT NULL,
                        item_description TEXT,
                        category TEXT NOT NULL,
                        subcategory TEXT,
                        unit TEXT NOT NULL,
                        minimum_stock REAL NOT NULL DEFAULT 0 CHECK (minimum_stock >= 0),
                        available_stock REAL NOT NULL DEFAULT 0 CHECK (available_stock >= 0),
                        supplier TEXT
                    );
                    CREATE TABLE transaction_table (
                        transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
                        item_id INTEGER NOT NULL,
                        transaction_type TEXT NOT NULL CHECK (transaction_type IN ('IN', 'OUT')),
                        transaction_date DATETIME NOT NULL,
                        issuer_id TEXT,
                        quantity REAL NOT NULL CHECK (quantity > 0),
                        remarks TEXT,
                        FOREIGN KEY (item_id) REFERENCES materials(item_id) ON UPDATE RESTRICT ON DELETE RESTRICT
                    );
                    CREATE TABLE products (
                        product_id TEXT PRIMARY KEY,
                        product_name TEXT NOT NULL,
                        product_description TEXT
                    );
                    CREATE TABLE bom_table (
                        bom_id INTEGER PRIMARY KEY AUTOINCREMENT,
                        product_id TEXT NOT NULL,
                        product_name TEXT NOT NULL,
                        product_description TEXT,
                        item_id INTEGER NOT NULL,
                        item_name TEXT NOT NULL,
                        item_description TEXT,
                        supplier TEXT,
                        item_quantity REAL NOT NULL CHECK (item_quantity > 0),
                        created_on DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
                        last_updated_on DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
                        UNIQUE (product_id, item_id),
                        FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE RESTRICT ON DELETE RESTRICT,
                        FOREIGN KEY (item_id) REFERENCES materials(item_id) ON UPDATE RESTRICT ON DELETE RESTRICT
                    );
                    """
                )
                legacy_db.executescript(SCHEMA)
                legacy_item = legacy_db.execute(
                    "INSERT INTO materials(item_name,category,unit) VALUES ('Cap','Passive','each') RETURNING item_id"
                ).fetchone()[0]
                with self.assertRaises(sqlite3.IntegrityError):
                    legacy_db.execute(
                        "INSERT INTO transaction_table(item_id,transaction_type,transaction_date,issuer_id,quantity) "
                        "VALUES (?, 'IN', '2026-12-03 10:00:00', 'qa', 1)",
                        (legacy_item,),
                    )
                legacy_db.execute(
                    "INSERT INTO transaction_table(item_id,transaction_type,transaction_date,issuer_id,quantity) "
                    "VALUES (?, 'IN', '01/05/18 14:20', 'qa', 3)",
                    (legacy_item,),
                )
                self.assertEqual(
                    legacy_db.execute("SELECT available_stock FROM materials WHERE item_id=?", (legacy_item,)).fetchone()[0],
                    3,
                )

    def balance(self, item):
        return self.db.execute("SELECT available_stock FROM materials WHERE item_id=?", (item,)).fetchone()[0]

    def test_products_and_bom(self):
        # Product ID generation, validation, lowercase normalization, uniqueness, immutability, and BOM sync.
        with self.assertRaises(ValueError):
            create_product(self.db, "   ")
        self.assertEqual(create_product(self.db, "Device 1", "Initial Desc"), "DEVICE01")
        self.assertEqual(create_product(self.db, "Device 2"), "DEVICE02")
        self.assertEqual(
            self.db.execute("SELECT product_name, product_description FROM products WHERE product_id='DEVICE01'").fetchone(),
            ("device 1", "initial desc"),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            create_product(self.db, "device 1")
        for bad_id, bad_name in [("PROD01", "x"), ("DEVICE", "x"), ("DEVICE01A", "x"), ("device03", "x"), ("DEVICE03", "   ")]:
            self.rejects("INSERT INTO products(product_id, product_name) VALUES (?, ?)", (bad_id, bad_name))
        self.rejects("UPDATE products SET product_id='DEVICE99' WHERE product_id='DEVICE01'")

        material = self.db.execute("INSERT INTO materials(item_name,item_description,category,unit,supplier) VALUES ('ESP32','chip','Controller','each','Acme') RETURNING item_id").fetchone()[0]
        material2 = self.db.execute("INSERT INTO materials(item_name,item_description,category,unit) VALUES ('Resistor','10k','Passives','each') RETURNING item_id").fetchone()[0]

        # Defaults to NULL for copied master columns and item_quantity; timestamps use DD/MM/YY HH:MM (24h).
        with self.db:
            self.db.execute("INSERT INTO bom_table(product_id,item_id) VALUES ('DEVICE01',?)", (material,))
        row = self.db.execute(
            "SELECT product_name,product_description,item_name,supplier,item_quantity,created_on,last_updated_on FROM bom_table"
        ).fetchone()
        self.assertEqual(row[:5], ("device 1", "initial desc", "esp32", "acme", None))
        self.assertRegex(row[5], r"^[0-9]{2}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}$")
        self.assertRegex(row[6], r"^[0-9]{2}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}$")

        # Next row is allowed when previous row is filled except qty (item_quantity may still be NULL).
        with self.db:
            self.db.execute("INSERT INTO bom_table(product_id,item_id) VALUES ('DEVICE01',?)", (material2,))

        # Next row is blocked if the previous row for that product has an unfilled non-qty required field.
        with self.db:
            self.db.execute("UPDATE bom_table SET item_name=NULL WHERE product_id='DEVICE01' AND item_id=?", (material2,))
        material3 = self.db.execute("INSERT INTO materials(item_name,category,unit) VALUES ('Cap','Passives','each') RETURNING item_id").fetchone()[0]
        self.rejects("INSERT INTO bom_table(product_id,item_id) VALUES ('DEVICE01',?)", (material3,))
        with self.db:
            self.db.execute("UPDATE bom_table SET item_name='resistor' WHERE product_id='DEVICE01' AND item_id=?", (material2,))

        # Duplicate (product_id, item_id) and duplicate bom_id are rejected.
        self.rejects("INSERT INTO bom_table(product_id,item_id) VALUES ('DEVICE01',?)", (material,))
        existing_bom_id = self.db.execute("SELECT MIN(bom_id) FROM bom_table").fetchone()[0]
        self.rejects("INSERT INTO bom_table(bom_id,product_id,item_id) VALUES (?,'DEVICE02',?)", (existing_bom_id, material))

        with self.db:
            self.db.execute("INSERT INTO bom_table(product_id,item_id,item_quantity) VALUES ('DEVICE02',?,1)", (material,))
        for prod, item, qty in [("MISSING", material, 1), ("DEVICE01", 99999, 1), ("DEVICE01", material3, 0), ("DEVICE01", material3, -2)]:
            self.rejects("INSERT INTO bom_table(product_id,item_id,item_quantity) VALUES (?,?,?)", (prod, item, qty))

        # Product name/description updates sync to bom_table in lowercase.
        with self.db:
            self.db.execute("UPDATE products SET product_name='Device 1 Rev2', product_description='Updated Desc' WHERE product_id='DEVICE01'")
        self.assertEqual(
            self.db.execute("SELECT DISTINCT product_name, product_description FROM bom_table WHERE product_id='DEVICE01'").fetchone(),
            ("device 1 rev2", "updated desc"),
        )

        # Product deletion is blocked while BOM exists, and allowed once its BOM is deleted.
        self.rejects("DELETE FROM products WHERE product_id='DEVICE02'")
        with self.db:
            self.db.execute("DELETE FROM bom_table WHERE product_id='DEVICE02'")
        with self.db:
            self.db.execute("DELETE FROM products WHERE product_id='DEVICE02'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM products WHERE product_id='DEVICE02'").fetchone()[0], 0)

        # Quantity can be filled anytime; created_on is retained while last_updated_on refreshes in DD/MM/YY HH:MM.
        original_stock = self.balance(material)
        with self.db:
            self.db.execute(
                "UPDATE bom_table SET created_on='01/12/26 10:00', last_updated_on='01/12/26 10:00' WHERE product_id='DEVICE01' AND item_id=?",
                (material,),
            )
            self.db.execute("UPDATE bom_table SET item_quantity=2 WHERE product_id='DEVICE01' AND item_id=?", (material,))
        updated = self.db.execute("SELECT item_quantity,created_on,last_updated_on FROM bom_table WHERE product_id='DEVICE01' AND item_id=?", (material,)).fetchone()
        self.assertEqual(updated[0], 2)
        self.assertEqual(updated[1], "01/12/26 10:00")
        self.assertRegex(updated[2], r"^[0-9]{2}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}$")
        self.assertNotEqual(updated[2], updated[1])
        self.assertEqual(self.balance(material), original_stock)

    def test_integrity_and_backup_restore(self):
        with self.db:
            self.db.execute("INSERT INTO products VALUES ('DEVICE01','Device',NULL)")
        backup_path = self.path.with_name("backup.db")
        with contextlib.closing(sqlite3.connect(backup_path)) as backup:
            with backup:
                self.db.backup(backup)
        with contextlib.closing(sqlite3.connect(backup_path)) as restored:
            self.assertEqual(restored.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertEqual(restored.execute("SELECT count(*) FROM products").fetchone()[0], 1)
            self.assertEqual(restored.execute("SELECT count(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").fetchone()[0], 6)
        self.assertEqual(self.db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_users_and_monthly_reports(self):
        # Default admin user is seeded by initialize() and protected from deletion.
        init_path = self.path.with_name("init_users.db")
        initialize(init_path)
        with contextlib.closing(sqlite3.connect(init_path)) as db:
            db.execute("PRAGMA foreign_keys=ON")
            admin = db.execute("SELECT username, role, password_hash, created_on FROM users WHERE username='admin'").fetchone()
            self.assertIsNotNone(admin)
            self.assertEqual(admin[0], "admin")
            self.assertEqual(admin[1], "admin")
            self.assertTrue(verify_password("admin123", admin[2]))
            self.assertRegex(admin[3], r"^[0-9]{2}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}$")
            with self.assertRaises(sqlite3.IntegrityError):
                with db:
                    db.execute("DELETE FROM users WHERE username='admin'")

            # Case-insensitive username uniqueness & lowercase normalization, and non-admin delete allowed.
            with db:
                db.execute(
                    "INSERT INTO users(username, full_name, password_hash, role) VALUES (?, ?, ?, 'user')",
                    ("EMP01", "Test Issuer", hash_password("secret")),
                )
            self.assertEqual(
                db.execute("SELECT username, full_name FROM users WHERE username='emp01'").fetchone(),
                ("emp01", "test issuer"),
            )
            with self.assertRaises(sqlite3.IntegrityError):
                with db:
                    db.execute(
                        "INSERT INTO users(username, password_hash) VALUES ('Emp01', ?)",
                        (hash_password("other"),),
                    )
            with db:
                db.execute("DELETE FROM users WHERE username='emp01'")

            # Monthly reports validation and storage.
            with db:
                db.execute(
                    "INSERT INTO monthly_reports(report_month, generated_by, report_data, remarks) "
                    "VALUES ('12/26', 'admin', '{\"items\": []}', 'december snapshot')"
                )
            rep = db.execute("SELECT report_month, generated_on, generated_by FROM monthly_reports").fetchone()
            self.assertEqual(rep[0], "12/26")
            self.assertRegex(rep[1], r"^[0-9]{2}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}$")
            self.assertEqual(rep[2], "admin")
            for bad_month in ("13/26", "00/26", "2026-12", "1/26"):
                with self.assertRaises(sqlite3.IntegrityError):
                    with db:
                        db.execute(
                            "INSERT INTO monthly_reports(report_month, generated_by, report_data) VALUES (?, 'admin', '{}')",
                            (bad_month,),
                        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
