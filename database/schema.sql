PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS materials (
    item_id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
    item_name TEXT NOT NULL,
    item_description TEXT,
    category TEXT NOT NULL,
    subcategory TEXT,
    unit TEXT NOT NULL,
    minimum_stock REAL NOT NULL DEFAULT 0 CHECK (minimum_stock >= 0),
    available_stock REAL NOT NULL DEFAULT 0 CHECK (available_stock >= 0),
    supplier TEXT,
    UNIQUE (item_name, category, subcategory)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_materials_item_id ON materials(item_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_materials_identity
ON materials(lower(item_name), lower(category), COALESCE(lower(subcategory), ''));

CREATE INDEX IF NOT EXISTS idx_materials_category_subcategory
ON materials(category, subcategory);

CREATE TABLE IF NOT EXISTS transaction_table (
    transaction_id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
    item_id INTEGER NOT NULL,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('IN', 'OUT')),
    transaction_date DATETIME NOT NULL CHECK (
        typeof(transaction_date) = 'text'
        AND transaction_date GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9] [0-9][0-9]:[0-9][0-9]'
        AND substr(transaction_date, 10, 2) <= '23'
        AND substr(transaction_date, 13, 2) <= '59'
        AND (
            substr(
                strftime(
                    '%d/%m/%Y %H:%M',
                    (CASE WHEN CAST(substr(transaction_date, 7, 2) AS INTEGER) >= 69 THEN '19' ELSE '20' END)
                    || substr(transaction_date, 7, 2) || '-' || substr(transaction_date, 4, 2) || '-' || substr(transaction_date, 1, 2)
                    || ' ' || substr(transaction_date, 10, 5)
                ),
                1, 6
            ) || substr(
                strftime(
                    '%d/%m/%Y %H:%M',
                    (CASE WHEN CAST(substr(transaction_date, 7, 2) AS INTEGER) >= 69 THEN '19' ELSE '20' END)
                    || substr(transaction_date, 7, 2) || '-' || substr(transaction_date, 4, 2) || '-' || substr(transaction_date, 1, 2)
                    || ' ' || substr(transaction_date, 10, 5)
                ),
                9, 8
            )
        ) IS transaction_date
    ),
    issuer_id TEXT NOT NULL CHECK (length(trim(issuer_id)) > 0),
    quantity REAL NOT NULL CHECK (quantity > 0),
    purpose TEXT DEFAULT NULL,
    remarks TEXT,
    FOREIGN KEY (item_id) REFERENCES materials(item_id) ON UPDATE RESTRICT ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_transaction_table_transaction_id ON transaction_table(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_table_item_id ON transaction_table(item_id);
CREATE INDEX IF NOT EXISTS idx_transaction_table_date ON transaction_table(transaction_date);

CREATE TABLE IF NOT EXISTS products (
    product_id TEXT PRIMARY KEY UNIQUE CHECK (
        product_id GLOB 'DEVICE[0-9][0-9]*'
        AND substr(product_id, 7) NOT GLOB '*[^0-9]*'
    ),
    product_name TEXT NOT NULL CHECK (length(trim(product_name)) > 0),
    product_description TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_products_product_id ON products(product_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_products_name
ON products(lower(product_name));

CREATE TABLE IF NOT EXISTS bom_table (
    bom_id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
    product_id TEXT NOT NULL,
    bom_name TEXT NOT NULL DEFAULT 'bom1' CHECK (length(trim(bom_name)) > 0),
    product_name TEXT DEFAULT NULL,
    product_description TEXT DEFAULT NULL,
    item_id INTEGER NOT NULL,
    item_name TEXT DEFAULT NULL,
    item_description TEXT DEFAULT NULL,
    supplier TEXT DEFAULT NULL,
    item_quantity REAL DEFAULT NULL CHECK (item_quantity IS NULL OR item_quantity > 0),
    created_by TEXT NOT NULL DEFAULT 'admin' CHECK (length(trim(created_by)) > 0),
    created_on DATETIME NOT NULL DEFAULT (
        substr(strftime('%d/%m/%Y %H:%M', 'now'), 1, 6)
        || substr(strftime('%d/%m/%Y %H:%M', 'now'), 9, 8)
    ) CHECK (
        typeof(created_on) = 'text'
        AND created_on GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9] [0-9][0-9]:[0-9][0-9]'
        AND substr(created_on, 10, 2) <= '23'
        AND substr(created_on, 13, 2) <= '59'
    ),
    last_updated_on DATETIME NOT NULL DEFAULT (
        substr(strftime('%d/%m/%Y %H:%M', 'now'), 1, 6)
        || substr(strftime('%d/%m/%Y %H:%M', 'now'), 9, 8)
    ) CHECK (
        typeof(last_updated_on) = 'text'
        AND last_updated_on GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9] [0-9][0-9]:[0-9][0-9]'
        AND substr(last_updated_on, 10, 2) <= '23'
        AND substr(last_updated_on, 13, 2) <= '59'
    ),
    UNIQUE (product_id, bom_name, item_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    FOREIGN KEY (item_id) REFERENCES materials(item_id) ON UPDATE RESTRICT ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_bom_table_bom_id ON bom_table(bom_id);
CREATE INDEX IF NOT EXISTS idx_bom_table_product_id ON bom_table(product_id);
CREATE INDEX IF NOT EXISTS idx_bom_table_item_id ON bom_table(item_id);

CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
    username TEXT NOT NULL UNIQUE CHECK (length(trim(username)) > 0),
    full_name TEXT DEFAULT NULL,
    password_hash TEXT NOT NULL CHECK (length(trim(password_hash)) > 0),
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
    permissions TEXT NOT NULL DEFAULT '[]',
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_on DATETIME NOT NULL DEFAULT (
        substr(strftime('%d/%m/%Y %H:%M', 'now'), 1, 6)
        || substr(strftime('%d/%m/%Y %H:%M', 'now'), 9, 8)
    ) CHECK (
        typeof(created_on) = 'text'
        AND created_on GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9] [0-9][0-9]:[0-9][0-9]'
        AND substr(created_on, 10, 2) <= '23'
        AND substr(created_on, 13, 2) <= '59'
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_user_id ON users(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username ON users(lower(username));

CREATE TABLE IF NOT EXISTS monthly_reports (
    report_id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
    report_month TEXT NOT NULL CHECK (
        typeof(report_month) = 'text'
        AND report_month GLOB '[0-9][0-9]/[0-9][0-9]'
        AND substr(report_month, 1, 2) BETWEEN '01' AND '12'
    ),
    generated_on DATETIME NOT NULL DEFAULT (
        substr(strftime('%d/%m/%Y %H:%M', 'now'), 1, 6)
        || substr(strftime('%d/%m/%Y %H:%M', 'now'), 9, 8)
    ) CHECK (
        typeof(generated_on) = 'text'
        AND generated_on GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9] [0-9][0-9]:[0-9][0-9]'
        AND substr(generated_on, 10, 2) <= '23'
        AND substr(generated_on, 13, 2) <= '59'
    ),
    generated_by TEXT NOT NULL CHECK (length(trim(generated_by)) > 0),
    report_data TEXT NOT NULL CHECK (length(trim(report_data)) > 0),
    remarks TEXT DEFAULT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_monthly_reports_report_id ON monthly_reports(report_id);
CREATE INDEX IF NOT EXISTS idx_monthly_reports_month ON monthly_reports(report_month);

DROP TRIGGER IF EXISTS transaction_validate_date;
CREATE TRIGGER transaction_validate_date
BEFORE INSERT ON transaction_table
WHEN typeof(NEW.transaction_date) != 'text'
    OR NEW.transaction_date NOT GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9] [0-9][0-9]:[0-9][0-9]'
    OR substr(NEW.transaction_date, 10, 2) > '23'
    OR substr(NEW.transaction_date, 13, 2) > '59'
    OR (
        substr(
            strftime(
                '%d/%m/%Y %H:%M',
                (CASE WHEN CAST(substr(NEW.transaction_date, 7, 2) AS INTEGER) >= 69 THEN '19' ELSE '20' END)
                || substr(NEW.transaction_date, 7, 2) || '-' || substr(NEW.transaction_date, 4, 2) || '-' || substr(NEW.transaction_date, 1, 2)
                || ' ' || substr(NEW.transaction_date, 10, 5)
            ),
            1, 6
        ) || substr(
            strftime(
                '%d/%m/%Y %H:%M',
                (CASE WHEN CAST(substr(NEW.transaction_date, 7, 2) AS INTEGER) >= 69 THEN '19' ELSE '20' END)
                || substr(NEW.transaction_date, 7, 2) || '-' || substr(NEW.transaction_date, 4, 2) || '-' || substr(NEW.transaction_date, 1, 2)
                || ' ' || substr(NEW.transaction_date, 10, 5)
            ),
            9, 8
        )
    ) IS NOT NEW.transaction_date
BEGIN
    SELECT RAISE(ABORT, 'transaction_date must be a valid DD/MM/YY HH:MM timestamp');
END;

CREATE TRIGGER IF NOT EXISTS transaction_before_insert
BEFORE INSERT ON transaction_table
BEGIN
    SELECT CASE WHEN NEW.transaction_type = 'OUT'
        AND NEW.quantity > COALESCE((SELECT available_stock FROM materials WHERE item_id = NEW.item_id), -1)
        THEN RAISE(ABORT, 'insufficient stock') END;
END;

CREATE TRIGGER IF NOT EXISTS transaction_after_insert
AFTER INSERT ON transaction_table
BEGIN
    UPDATE materials
    SET available_stock = available_stock + CASE NEW.transaction_type WHEN 'IN' THEN NEW.quantity ELSE -NEW.quantity END
    WHERE item_id = NEW.item_id;
END;

CREATE TRIGGER IF NOT EXISTS materials_stock_balance_guard
BEFORE UPDATE OF available_stock ON materials
WHEN NEW.available_stock != COALESCE((
    SELECT SUM(CASE transaction_type WHEN 'IN' THEN quantity ELSE -quantity END)
    FROM transaction_table WHERE item_id = OLD.item_id
), 0)
BEGIN
    SELECT RAISE(ABORT, 'available_stock is maintained by stock transactions');
END;

CREATE TRIGGER IF NOT EXISTS materials_prevent_delete
BEFORE DELETE ON materials
BEGIN
    SELECT RAISE(ABORT, 'materials cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS materials_lowercase_insert
AFTER INSERT ON materials
WHEN NEW.item_name != lower(NEW.item_name)
    OR (NEW.item_description IS NOT NULL AND NEW.item_description != lower(NEW.item_description))
    OR NEW.category != lower(NEW.category)
    OR (NEW.subcategory IS NOT NULL AND NEW.subcategory != lower(NEW.subcategory))
    OR NEW.unit != lower(NEW.unit)
    OR (NEW.supplier IS NOT NULL AND NEW.supplier != lower(NEW.supplier))
BEGIN
    UPDATE materials SET
        item_name = lower(NEW.item_name),
        item_description = lower(NEW.item_description),
        category = lower(NEW.category),
        subcategory = lower(NEW.subcategory),
        unit = lower(NEW.unit),
        supplier = lower(NEW.supplier)
    WHERE item_id = NEW.item_id;
END;

CREATE TRIGGER IF NOT EXISTS materials_lowercase_update
AFTER UPDATE OF item_name, item_description, category, subcategory, unit, supplier ON materials
WHEN NEW.item_name != lower(NEW.item_name)
    OR (NEW.item_description IS NOT NULL AND NEW.item_description != lower(NEW.item_description))
    OR NEW.category != lower(NEW.category)
    OR (NEW.subcategory IS NOT NULL AND NEW.subcategory != lower(NEW.subcategory))
    OR NEW.unit != lower(NEW.unit)
    OR (NEW.supplier IS NOT NULL AND NEW.supplier != lower(NEW.supplier))
BEGIN
    UPDATE materials SET
        item_name = lower(NEW.item_name),
        item_description = lower(NEW.item_description),
        category = lower(NEW.category),
        subcategory = lower(NEW.subcategory),
        unit = lower(NEW.unit),
        supplier = lower(NEW.supplier)
    WHERE item_id = NEW.item_id;
END;

CREATE TRIGGER IF NOT EXISTS transaction_immutable_update
BEFORE UPDATE ON transaction_table
BEGIN
    SELECT RAISE(ABORT, 'stock transactions are immutable');
END;

CREATE TRIGGER IF NOT EXISTS transaction_immutable_delete
BEFORE DELETE ON transaction_table
BEGIN
    SELECT RAISE(ABORT, 'stock transactions are immutable');
END;

CREATE TRIGGER IF NOT EXISTS products_immutable_product_id
BEFORE UPDATE OF product_id ON products
BEGIN
    SELECT RAISE(ABORT, 'product_id is immutable');
END;

CREATE TRIGGER IF NOT EXISTS products_lowercase_insert
AFTER INSERT ON products
WHEN NEW.product_name != lower(NEW.product_name)
    OR (NEW.product_description IS NOT NULL AND NEW.product_description != lower(NEW.product_description))
BEGIN
    UPDATE products SET
        product_name = lower(NEW.product_name),
        product_description = lower(NEW.product_description)
    WHERE product_id = NEW.product_id;
END;

CREATE TRIGGER IF NOT EXISTS products_lowercase_update
AFTER UPDATE OF product_name, product_description ON products
WHEN NEW.product_name != lower(NEW.product_name)
    OR (NEW.product_description IS NOT NULL AND NEW.product_description != lower(NEW.product_description))
BEGIN
    UPDATE products SET
        product_name = lower(NEW.product_name),
        product_description = lower(NEW.product_description)
    WHERE product_id = NEW.product_id;
END;

DROP TRIGGER IF EXISTS products_sync_bom_update;
CREATE TRIGGER products_sync_bom_update
AFTER UPDATE OF product_name, product_description ON products
BEGIN
    UPDATE bom_table SET
        product_name = lower(NEW.product_name),
        product_description = lower(NEW.product_description),
        last_updated_on = (
            substr(strftime('%d/%m/%Y %H:%M', 'now'), 1, 6)
            || substr(strftime('%d/%m/%Y %H:%M', 'now'), 9, 8)
        )
    WHERE product_id = NEW.product_id;
END;

DROP TRIGGER IF EXISTS bom_require_previous_row_filled;
CREATE TRIGGER bom_require_previous_row_filled
BEFORE INSERT ON bom_table
WHEN EXISTS (
    SELECT 1
    FROM (
        SELECT product_id, product_name, item_id, item_name
        FROM bom_table
        WHERE product_id = NEW.product_id AND lower(bom_name) = lower(NEW.bom_name)
        ORDER BY bom_id DESC
        LIMIT 1
    ) prev
    WHERE prev.product_id IS NULL
        OR length(trim(COALESCE(prev.product_name, ''))) = 0
        OR prev.item_id IS NULL
        OR length(trim(COALESCE(prev.item_name, ''))) = 0
)
BEGIN
    SELECT RAISE(ABORT, 'previous BOM row must be filled before adding the next row');
END;

CREATE TRIGGER IF NOT EXISTS bom_copy_master_data_insert
AFTER INSERT ON bom_table
BEGIN
    UPDATE bom_table SET
        bom_name = lower(trim(NEW.bom_name)),
        created_by = lower(trim(NEW.created_by)),
        product_name = (SELECT product_name FROM products WHERE product_id = NEW.product_id),
        product_description = (SELECT product_description FROM products WHERE product_id = NEW.product_id),
        item_name = (SELECT item_name FROM materials WHERE item_id = NEW.item_id),
        item_description = (SELECT item_description FROM materials WHERE item_id = NEW.item_id),
        supplier = (SELECT supplier FROM materials WHERE item_id = NEW.item_id)
    WHERE bom_id = NEW.bom_id;
END;

DROP TRIGGER IF EXISTS bom_copy_master_data_update;
CREATE TRIGGER bom_copy_master_data_update
AFTER UPDATE OF product_id, item_id, bom_name ON bom_table
BEGIN
    UPDATE bom_table SET
        bom_name = lower(trim(NEW.bom_name)),
        product_name = (SELECT product_name FROM products WHERE product_id = NEW.product_id),
        product_description = (SELECT product_description FROM products WHERE product_id = NEW.product_id),
        item_name = (SELECT item_name FROM materials WHERE item_id = NEW.item_id),
        item_description = (SELECT item_description FROM materials WHERE item_id = NEW.item_id),
        supplier = (SELECT supplier FROM materials WHERE item_id = NEW.item_id),
        last_updated_on = (
            substr(strftime('%d/%m/%Y %H:%M', 'now'), 1, 6)
            || substr(strftime('%d/%m/%Y %H:%M', 'now'), 9, 8)
        )
    WHERE bom_id = NEW.bom_id;
END;

DROP TRIGGER IF EXISTS bom_refresh_update_timestamp;
CREATE TRIGGER bom_refresh_update_timestamp
AFTER UPDATE OF item_quantity, product_id, item_id, bom_name ON bom_table
WHEN NEW.last_updated_on = OLD.last_updated_on
BEGIN
    UPDATE bom_table SET last_updated_on = (
        substr(strftime('%d/%m/%Y %H:%M', 'now'), 1, 6)
        || substr(strftime('%d/%m/%Y %H:%M', 'now'), 9, 8)
    ) WHERE bom_id = NEW.bom_id;
END;

CREATE TRIGGER IF NOT EXISTS users_lowercase_insert
AFTER INSERT ON users
WHEN NEW.username != lower(NEW.username)
    OR (NEW.full_name IS NOT NULL AND NEW.full_name != lower(NEW.full_name))
BEGIN
    UPDATE users SET
        username = lower(NEW.username),
        full_name = lower(NEW.full_name)
    WHERE user_id = NEW.user_id;
END;

CREATE TRIGGER IF NOT EXISTS users_lowercase_update
AFTER UPDATE OF username, full_name ON users
WHEN NEW.username != lower(NEW.username)
    OR (NEW.full_name IS NOT NULL AND NEW.full_name != lower(NEW.full_name))
BEGIN
    UPDATE users SET
        username = lower(NEW.username),
        full_name = lower(NEW.full_name)
    WHERE user_id = NEW.user_id;
END;

CREATE TRIGGER IF NOT EXISTS users_protect_admin_delete
BEFORE DELETE ON users
WHEN lower(OLD.username) = 'admin'
BEGIN
    SELECT RAISE(ABORT, 'default admin user cannot be deleted');
END;
