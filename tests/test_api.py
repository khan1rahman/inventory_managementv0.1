"""Modular FastAPI API tests against an isolated temporary SQLite database."""
import os
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

try:
    from fastapi.testclient import TestClient
    from backend.app.main import create_app
except ModuleNotFoundError:  # pragma: no cover
    TestClient = None
    create_app = None


@unittest.skipIf(TestClient is None, "fastapi/httpx not installed in current Python interpreter")
class ModularApiTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.temp.name) / "api_modular.db"
        self._prev_db = os.environ.get("INVENTORY_DB_PATH")
        self._prev_auth = os.environ.get("INVENTORY_AUTH_ENABLED")
        os.environ["INVENTORY_DB_PATH"] = str(self.db_path)
        os.environ["INVENTORY_AUTH_ENABLED"] = "false"
        self.app = create_app()
        self._cm = TestClient(self.app)
        self.client = self._cm.__enter__()

    def tearDown(self):
        self._cm.__exit__(None, None, None)
        if self._prev_db is None:
            os.environ.pop("INVENTORY_DB_PATH", None)
        else:
            os.environ["INVENTORY_DB_PATH"] = self._prev_db
        if self._prev_auth is None:
            os.environ.pop("INVENTORY_AUTH_ENABLED", None)
        else:
            os.environ["INVENTORY_AUTH_ENABLED"] = self._prev_auth
        self.temp.cleanup()

    def test_health_auth_and_users_page1(self):
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["counts"]["users"], 1)
        self.assertEqual(self.client.get("/docs").status_code, 200)
        self.assertEqual(self.client.get("/openapi.json").status_code, 200)

        # Default admin login & logout
        bad_login = self.client.post("/api/v1/auth/login", json={"username": "admin", "password": "wrong"})
        self.assertEqual(bad_login.status_code, 401)
        login = self.client.post("/api/v1/auth/login", json={"username": "admin", "password": "admin123"})
        self.assertEqual(login.status_code, 200)
        token = login.json()["access_token"]
        self.assertEqual(login.json()["user"]["username"], "admin")
        self.assertEqual(
            self.client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).json()["user"]["username"],
            "admin",
        )
        self.assertEqual(self.client.post("/api/v1/auth/logout").json()["status"], "logged_out")

        # Create & delete issuer user; default admin cannot be deleted.
        u1 = self.client.post(
            "/api/v1/users",
            json={"username": "EMP01", "full_name": "Test Issuer", "password": "pass1234", "role": "user"},
        )
        self.assertEqual(u1.status_code, 201)
        self.assertEqual(u1.json()["username"], "emp01")
        self.assertEqual(self.client.delete("/api/v1/users/1").status_code, 409)
        self.assertEqual(self.client.delete(f"/api/v1/users/{u1.json()['user_id']}").status_code, 204)

    def test_materials_transactions_issue_planner_products_bom_reports(self):
        # Page 1: create second active user for issuing
        self.client.post(
            "/api/v1/users",
            json={"username": "rahul", "full_name": "Rahul", "password": "pass1234", "role": "user"},
        )

        # Page 2: Materials (add/read/modify only, alerts, no delete)
        m1 = self.client.post(
            "/api/v1/materials",
            json={
                "item_name": "ESP32-S3",
                "category": "Microcontrollers",
                "subcategory": "ESP_Dev_Boards",
                "unit": "pcs",
                "minimum_stock": 5,
                "supplier": "Robu",
            },
        ).json()
        m2 = self.client.post(
            "/api/v1/materials",
            json={
                "item_name": "10k Resistor",
                "category": "Passive_Components",
                "subcategory": "Resistors",
                "unit": "pcs",
                "minimum_stock": 10,
            },
        ).json()
        self.assertEqual(self.client.delete(f"/api/v1/materials/{m1['item_id']}").status_code, 405)
        self.assertEqual(self.client.get("/api/v1/materials/alerts").json()["low_stock_count"], 2)

        # Page 2 & 3: IN transactions & chronological/issuer sorting & receipt print
        tx1 = self.client.post(
            "/api/v1/transactions",
            json={
                "item_id": m1["item_id"],
                "transaction_type": "IN",
                "transaction_date": "02/12/26 09:00",
                "issuer_id": "admin",
                "quantity": 20,
                "remarks": "purchase 1",
            },
        )
        self.assertEqual(tx1.status_code, 201)
        self.client.post(
            "/api/v1/transactions",
            json={
                "item_id": m2["item_id"],
                "transaction_type": "IN",
                "transaction_date": "01/12/26 08:00",
                "issuer_id": "rahul",
                "quantity": 50,
            },
        )
        # Unknown issuer rejected
        self.assertEqual(
            self.client.post(
                "/api/v1/transactions",
                json={
                    "item_id": m1["item_id"],
                    "transaction_type": "IN",
                    "transaction_date": "03/12/26 09:00",
                    "issuer_id": "ghost_user",
                    "quantity": 1,
                },
            ).status_code,
            404,
        )

        # Chronological sort check (01/12/26 before 02/12/26)
        sorted_tx = self.client.get("/api/v1/transactions?sort_by=date&sort_order=asc").json()
        self.assertEqual([t["transaction_date"] for t in sorted_tx], ["01/12/26 08:00", "02/12/26 09:00"])

        # Page 4: Products & BOM
        prod = self.client.post("/api/v1/products", json={"product_name": "Relay Controller"}).json()
        self.assertEqual(prod["product_id"], "DEVICE01")
        b1 = self.client.post("/api/v1/bom", json={"product_id": "DEVICE01", "item_id": m1["item_id"]}).json()
        b2 = self.client.post("/api/v1/bom", json={"product_id": "DEVICE01", "item_id": m2["item_id"], "item_quantity": 4}).json()
        self.assertIsNone(b1["item_quantity"])

        # Prepare before filling b1 quantity flags missing_bom_quantity
        prep_incomplete = self.client.post(
            "/api/v1/issue-planner/prepare-from-bom",
            json={"product_id": "DEVICE01", "product_quantity": 3},
        ).json()
        self.assertFalse(prep_incomplete["all_ready"])
        self.assertEqual(prep_incomplete["items"][0]["status"], "missing_bom_quantity")

        # Fill b1 quantity anytime, then prepare & commit batch OUT (Page 3)
        self.client.patch(f"/api/v1/bom/{b1['bom_id']}", json={"item_quantity": 2})
        prep_ready = self.client.post(
            "/api/v1/issue-planner/prepare-from-bom",
            json={"product_id": "DEVICE01", "product_quantity": 3},
        ).json()
        self.assertTrue(prep_ready["all_ready"])
        self.assertEqual([i["required_quantity"] for i in prep_ready["items"]], [6.0, 12.0])

        commit = self.client.post(
            "/api/v1/issue-planner/commit",
            json={
                "items": [
                    {"item_id": m1["item_id"], "quantity": 6},
                    {"item_id": m2["item_id"], "quantity": 12},
                ],
                "transaction_date": "03/12/26 15:20",
                "issuer_id": "rahul",
                "remarks": "build 3x DEVICE01",
            },
        )
        self.assertEqual(commit.status_code, 201)
        self.assertEqual(commit.json()["total_lines"], 2)

        # Print receipt for OUT transaction
        out_tx_id = commit.json()["transactions"][0]["transaction_id"]
        receipt = self.client.get(f"/api/v1/transactions/{out_tx_id}/receipt")
        self.assertEqual(receipt.status_code, 200)
        self.assertEqual(receipt.json()["issuer_id"], "rahul")
        self.assertEqual(receipt.json()["balance_after"], 14.0)

        # Page 1: Dashboard summary & global search
        dash = self.client.get("/api/v1/dashboard/summary").json()
        self.assertEqual(dash["total_materials"], 2)
        self.assertEqual(dash["total_products"], 1)
        self.assertEqual(dash["last_in"]["item_id"], m2["item_id"])
        self.assertEqual(dash["last_out"]["issuer_id"], "rahul")

        search = self.client.get("/api/v1/dashboard/search?q=rahul").json()
        self.assertEqual(len(search["users"]), 1)

        # Page 5: Monthly report generation, history saving, CSV export, and deletion
        rep = self.client.post(
            "/api/v1/reports/monthly/generate",
            json={"report_month": "12/26", "generated_by": "admin", "save": True, "remarks": "december audit"},
        )
        self.assertEqual(rep.status_code, 201)
        rep_body = rep.json()
        self.assertEqual(rep_body["report_data"]["total_in_quantity"], 70.0)
        self.assertEqual(rep_body["report_data"]["total_out_quantity"], 18.0)

        saved_list = self.client.get("/api/v1/reports/monthly?report_month=12/26").json()
        self.assertEqual(len(saved_list), 1)
        csv_res = self.client.get(f"/api/v1/reports/monthly/{rep_body['report_id']}/export?format=csv")
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn("esp32-s3", csv_res.text)
        self.assertEqual(self.client.delete(f"/api/v1/reports/monthly/{rep_body['report_id']}").status_code, 204)

    def test_auth_enforcement_toggle(self):
        os.environ["INVENTORY_AUTH_ENABLED"] = "true"
        self.assertEqual(self.client.get("/api/v1/materials").status_code, 401)
        token = self.client.post("/api/v1/auth/login", json={"username": "admin", "password": "admin123"}).json()["access_token"]
        self.assertEqual(
            self.client.get("/api/v1/materials", headers={"Authorization": f"Bearer {token}"}).status_code,
            200,
        )

    def test_rbac_multi_bom_batch_in_purpose_and_auto_reports(self):
        admin_token = self.client.post(
            "/api/v1/auth/login", json={"username": "admin", "password": "admin123"}
        ).json()["access_token"]
        admin_hdr = {"Authorization": f"Bearer {admin_token}"}

        catalog = self.client.get("/api/v1/users/permissions-catalog", headers=admin_hdr).json()
        self.assertEqual(len(catalog), 12)

        # Create issuer-only user2 and multi-permission user1
        u_issue = self.client.post(
            "/api/v1/users",
            headers=admin_hdr,
            json={
                "username": "user2",
                "full_name": "Issue Only",
                "password": "pass1234",
                "role": "user",
                "permissions": ["stock:out"],
            },
        )
        self.assertEqual(u_issue.status_code, 201)
        u2_token = self.client.post(
            "/api/v1/auth/login", json={"username": "user2", "password": "pass1234"}
        ).json()["access_token"]
        u2_hdr = {"Authorization": f"Bearer {u2_token}"}

        # Non-admin cannot create users or create materials; can read materials
        self.assertEqual(self.client.get("/api/v1/materials", headers=u2_hdr).status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/v1/users",
                headers=u2_hdr,
                json={"username": "bad", "password": "pass1234", "role": "user"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/materials",
                headers=u2_hdr,
                json={"item_name": "cap", "category": "passive", "unit": "pcs"},
            ).status_code,
            403,
        )

        # Admin creates material + bulk IN + product + two BOMs (bom1 older, bom2 latest)
        m1 = self.client.post(
            "/api/v1/materials",
            headers=admin_hdr,
            json={
                "item_name": "res 10k",
                "item_description": "0805 1% resistor",
                "category": "passive",
                "subcategory": "resistors",
                "unit": "pcs",
                "minimum_stock": 5,
                "supplier": "mouser",
            },
        ).json()
        batch_in = self.client.post(
            "/api/v1/transactions/batch-in",
            headers=admin_hdr,
            json={
                "items": [{"item_id": m1["item_id"], "quantity": 50}],
                "transaction_date": "03/12/26 09:00",
                "issuer_id": "admin",
                "remarks": "Restock reel",
            },
        )
        self.assertEqual(batch_in.status_code, 201)

        prod = self.client.post(
            "/api/v1/products",
            headers=admin_hdr,
            json={"product_name": "ctrl-board", "product_description": "main ctrl"},
        ).json()

        bom1 = self.client.post(
            "/api/v1/bom/batch",
            headers=admin_hdr,
            json={
                "product_id": prod["product_id"],
                "bom_name": "BOM1",
                "items": [{"item_id": m1["item_id"], "item_quantity": 2}],
            },
        )
        self.assertEqual(bom1.status_code, 201)
        self.assertEqual(bom1.json()[0]["bom_name"], "bom1")
        self.assertEqual(bom1.json()[0]["created_by"], "admin")

        bom2 = self.client.post(
            "/api/v1/bom/batch",
            headers=admin_hdr,
            json={
                "product_id": prod["product_id"],
                "bom_name": "BOM2",
                "items": [{"item_id": m1["item_id"], "item_quantity": 4}],
            },
        )
        self.assertEqual(bom2.status_code, 201)

        groups = self.client.get(f"/api/v1/products/{prod['product_id']}/boms", headers=u2_hdr).json()
        self.assertEqual(len(groups), 2)

        # Issue planner defaults to latest BOM (bom2 -> 4 * 3 = 12)
        prep = self.client.post(
            "/api/v1/issue-planner/prepare-from-bom",
            headers=u2_hdr,
            json={"product_id": prod["product_id"], "product_quantity": 3},
        ).json()
        self.assertEqual(prep["bom_name"], "bom2")
        self.assertEqual(prep["items"][0]["required_quantity"], 12.0)

        # user2 (stock:out permission only) can commit OUT with purpose
        commit = self.client.post(
            "/api/v1/issue-planner/commit",
            headers=u2_hdr,
            json={
                "items": [{"item_id": m1["item_id"], "quantity": 12, "purpose": prod["product_id"]}],
                "transaction_date": "03/12/26 10:15",
                "issuer_id": "user2",
            },
        )
        self.assertEqual(commit.status_code, 201)
        self.assertEqual(commit.json()["transactions"][0]["purpose"], prod["product_id"].lower())

        dash = self.client.get("/api/v1/dashboard/summary", headers=u2_hdr).json()
        self.assertEqual(dash["last_in"]["supplier"], "mouser")
        self.assertEqual(dash["last_out"]["issuer_id"], "user2")

        # Update permissions of user2 to also allow reports:generate
        self.assertEqual(
            self.client.patch(
                f"/api/v1/users/{u_issue.json()['user_id']}",
                headers=admin_hdr,
                json={"permissions": ["stock:out", "reports:generate"]},
            ).status_code,
            200,
        )
        u2_rep = self.client.post(
            "/api/v1/reports/monthly/generate",
            headers=u2_hdr,
            json={"report_month": "12/26", "generated_by": "user2", "save": True},
        )
        self.assertEqual(u2_rep.status_code, 201)
        row = u2_rep.json()["report_data"]["materials"][0]
        self.assertEqual(row["item_description"], "0805 1% resistor")
        self.assertEqual(row["total_transactions"], 2)
        self.assertFalse(row["out_of_stock"])

        # Auto-report trigger creates previous month snapshot idempotently
        auto1 = self.client.post("/api/v1/reports/monthly/auto-run", headers=admin_hdr)
        self.assertEqual(auto1.status_code, 200)


if __name__ == "__main__":
    unittest.main(verbosity=2)
