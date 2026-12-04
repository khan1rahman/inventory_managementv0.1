# Database Schema

Database file: `data/inventory_manager.db`. The authoritative DDL is `schema.sql`. SQLite foreign keys are enabled on every application connection. WAL journaling and a 30-second busy timeout are configured during initialization.

## Tables and columns

### `materials`

| Column | Type | Purpose / constraints |
|---|---|---|
| item_id | INTEGER | AUTOINCREMENT primary key |
| item_name | TEXT | Required material name |
| item_description | TEXT | Optional description |
| category | TEXT | Required category |
| subcategory | TEXT | Optional subcategory |
| unit | TEXT | Required unit of measure |
| minimum_stock | REAL | Minimum desired stock; default 0, nonnegative |
| available_stock | REAL | Maintained balance; default 0, nonnegative |
| supplier | TEXT | Optional simple supplier name |

Materials support insert, read, and update operations only; deletions are blocked by the `materials_prevent_delete` trigger. All text fields in `materials` (`item_name`, `item_description`, `category`, `subcategory`, `unit`, `supplier`) are normalized to lowercase by `materials_lowercase_insert` / `materials_lowercase_update`, and item identity `(lower(item_name), lower(category), COALESCE(lower(subcategory), ''))` is enforced as unique by `uq_materials_identity`.

### `transaction_table`

| Column | Type | Purpose / constraints |
|---|---|---|
| transaction_id | INTEGER | AUTOINCREMENT primary key |
| item_id | INTEGER | Required FK to materials.item_id |
| transaction_type | TEXT | Required uppercase `IN` or `OUT` |
| transaction_date | DATETIME | Required caller-supplied event timestamp (`DD/MM/YY HH:MM`, 24-hour) |
| issuer_id | TEXT | Required non-empty issuer identifier |
| quantity | REAL | Required positive amount |
| remarks | TEXT | Optional note |

Indexes cover item_id and transaction_date. Ledger rows cannot be updated or deleted. `transaction_date` must be supplied manually in `DD/MM/YY HH:MM` 24-hour format (historical dates allowed), `transaction_type` must be uppercase `IN` or `OUT`, and `issuer_id` is compulsory; all are validated by both `database.operations.record_stock` and the database. An insert trigger applies the quantity to materials.available_stock atomically; OUT must have sufficient balance.

### `products`

| Column | Type | Purpose / constraints |
|---|---|---|
| product_id | TEXT | Primary key (`DEVICE01`, ...), immutable, assigned by `database.operations.create_product` |
| product_name | TEXT | Required non-blank name, normalized to lowercase, unique case-insensitively (`uq_products_name`) |
| product_description | TEXT | Optional description, normalized to lowercase |

The helper reserves a write transaction with `BEGIN IMMEDIATE`, reads the highest numeric DEVICE suffix, and inserts the next ID (`DEVICE01`, `DEVICE02`, ...). IDs are not random, callers do not supply IDs, and `product_id` cannot be edited (`products_immutable_product_id`). `product_name` and `product_description` are normalized to lowercase (`products_lowercase_insert` / `products_lowercase_update`), updates to `product_name` or `product_description` sync to `bom_table` (`products_sync_bom_update`), and deleting a product is rejected while any `bom_table` row references it (`ON DELETE RESTRICT`).

### `bom_table`

| Column | Type | Purpose / constraints |
|---|---|---|
| bom_id | INTEGER | AUTOINCREMENT UNIQUE primary key (`uq_bom_table_bom_id`) |
| product_id | TEXT | Required FK to products.product_id |
| product_name | TEXT | Default `NULL`; copied by database trigger from products |
| product_description | TEXT | Default `NULL`; copied from products |
| item_id | INTEGER | Required FK to materials.item_id (material must exist in `materials`) |
| item_name | TEXT | Default `NULL`; copied by database trigger from materials |
| item_description | TEXT | Default `NULL`; copied from materials |
| supplier | TEXT | Default `NULL`; copied from materials |
| item_quantity | REAL | Default `NULL`; when set, must be positive (`> 0`); can be filled anytime |
| created_on | DATETIME | Database timestamp (`DD/MM/YY HH:MM`, 24-hour), retained on edit |
| last_updated_on | DATETIME | Database timestamp (`DD/MM/YY HH:MM`, 24-hour), refreshed when row is edited |

`(product_id, item_id)` is unique, so a material can appear in multiple products but only once per product. `bom_id` is explicitly unique (`PRIMARY KEY AUTOINCREMENT UNIQUE` + `uq_bom_table_bom_id`). `bom_require_previous_row_filled` prevents adding a subsequent BOM row for a product if its previous row has any required non-quantity field (`product_id`, `product_name`, `item_id`, `item_name`) unfilled, while `item_quantity` may remain `NULL` and be filled anytime. Full CRUD is supported on `bom_table`; BOM triggers populate copied master fields and do not modify stock. Indexes cover `bom_id`, `product_id`, and `item_id`.

### `users`

| Column | Type | Purpose / constraints |
|---|---|---|
| user_id | INTEGER | AUTOINCREMENT UNIQUE primary key (`uq_users_user_id`) |
| username | TEXT | Required non-blank unique username (`uq_users_username`), normalized to lowercase; also used as `issuer_id` |
| full_name | TEXT | Optional display name, normalized to lowercase |
| password_hash | TEXT | PBKDF2-HMAC-SHA256 password hash |
| role | TEXT | `'admin'` or `'user'` (default `'user'`) |
| is_active | INTEGER | `1` (active) or `0` (disabled) |
| created_on | DATETIME | Database timestamp (`DD/MM/YY HH:MM`, 24-hour) |

Default `admin` user is created idempotently during database initialization and protected from deletion (`users_protect_admin_delete`). Non-admin users can be created and deleted without breaking historical `transaction_table` records.

### `monthly_reports`

| Column | Type | Purpose / constraints |
|---|---|---|
| report_id | INTEGER | AUTOINCREMENT UNIQUE primary key (`uq_monthly_reports_report_id`) |
| report_month | TEXT | Required `MM/YY` month identifier (`01/YY`–`12/YY`) |
| generated_on | DATETIME | Database timestamp (`DD/MM/YY HH:MM`, 24-hour) |
| generated_by | TEXT | Required non-empty username/actor |
| report_data | TEXT | Saved JSON snapshot of monthly stock report |
| remarks | TEXT | Optional note |

Primary keys across all six tables also carry explicit `UNIQUE` constraints/indexes (`uq_materials_item_id`, `uq_transaction_table_transaction_id`, `uq_products_product_id`, `uq_bom_table_bom_id`, `uq_users_user_id`, `uq_monthly_reports_report_id`).

## Relationships and stock rules

- One material has many transaction rows.
- One product has many BOM rows.
- One material can occur in many BOM rows.
- The transaction ledger is the balance source. IN adds and OUT subtracts. Direct balance changes inconsistent with the ledger are rejected. Stock adjustments are not an approved transaction type; future adjustment design needs a decision.
- No product-to-BOM transaction or production issue relation exists in this phase.

```mermaid
erDiagram
  materials ||--o{ transaction_table : records
  products ||--o{ bom_table : includes
  materials ||--o{ bom_table : component
```
