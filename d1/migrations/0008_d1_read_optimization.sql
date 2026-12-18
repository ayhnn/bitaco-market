-- Bitaco Market D1 Migration 0008: Composite Expression Indexes & FTS5 Search
-- Eliminates full-table scans across ~2,471 products on storefront, shop browse, sorting, and search.

CREATE INDEX IF NOT EXISTS products_created_order_idx
  ON products (created_at DESC, sort_order ASC);

CREATE INDEX IF NOT EXISTS products_orderable_featured_idx
  ON products (
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    featured DESC,
    sort_order ASC,
    name ASC
  );

CREATE INDEX IF NOT EXISTS products_orderable_price_asc_idx
  ON products (
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    price_iqd ASC,
    sort_order ASC,
    name ASC
  );

CREATE INDEX IF NOT EXISTS products_orderable_price_desc_idx
  ON products (
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    price_iqd DESC,
    sort_order ASC,
    name ASC
  );

CREATE INDEX IF NOT EXISTS products_cat_orderable_featured_idx
  ON products (
    category_id,
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    featured DESC,
    sort_order ASC,
    name ASC
  );

CREATE INDEX IF NOT EXISTS products_cat_orderable_price_asc_idx
  ON products (
    category_id,
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    price_iqd ASC,
    sort_order ASC,
    name ASC
  );

CREATE INDEX IF NOT EXISTS products_cat_orderable_price_desc_idx
  ON products (
    category_id,
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    price_iqd DESC,
    sort_order ASC,
    name ASC
  );

CREATE VIRTUAL TABLE IF NOT EXISTS products_fts USING fts5(
  name,
  unit,
  description,
  category_name,
  product_id,
  tokenize='unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS products_fts_ai AFTER INSERT ON products BEGIN
  INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
  VALUES (
    NEW.rowid,
    NEW.name,
    NEW.unit,
    NEW.description,
    COALESCE((SELECT name FROM categories WHERE id = NEW.category_id), ''),
    NEW.id
  );
END;

CREATE TRIGGER IF NOT EXISTS products_fts_ad AFTER DELETE ON products BEGIN
  DELETE FROM products_fts WHERE rowid = OLD.rowid;
END;

CREATE TRIGGER IF NOT EXISTS products_fts_au AFTER UPDATE OF category_id, name, unit, description ON products BEGIN
  DELETE FROM products_fts WHERE rowid = OLD.rowid;
  INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
  VALUES (
    NEW.rowid,
    NEW.name,
    NEW.unit,
    NEW.description,
    COALESCE((SELECT name FROM categories WHERE id = NEW.category_id), ''),
    NEW.id
  );
END;

CREATE TRIGGER IF NOT EXISTS categories_fts_au AFTER UPDATE OF name ON categories BEGIN
  DELETE FROM products_fts WHERE rowid IN (SELECT rowid FROM products WHERE category_id = NEW.id);
  INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
  SELECT p.rowid, p.name, p.unit, p.description, NEW.name, p.id
  FROM products p
  WHERE p.category_id = NEW.id;
END;

DELETE FROM products_fts;

INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
SELECT p.rowid, p.name, p.unit, p.description, COALESCE(c.name, ''), p.id
FROM products p
LEFT JOIN categories c ON c.id = p.category_id;

INSERT OR IGNORE INTO seed_markers (key) VALUES ('d1-read-opt-v1');
