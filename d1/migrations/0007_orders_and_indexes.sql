-- Bitaco Market D1 Migration 0007: Persisted Customer Orders & Query Indexes

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  items_json TEXT NOT NULL,
  items_count INTEGER NOT NULL DEFAULT 0,
  subtotal_iqd INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_iqd >= 0),
  delivery_fee_iqd INTEGER CHECK (delivery_fee_iqd IS NULL OR delivery_fee_iqd >= 0),
  total_iqd INTEGER NOT NULL DEFAULT 0 CHECK (total_iqd >= 0),
  status TEXT NOT NULL DEFAULT 'pending',
  source TEXT NOT NULL DEFAULT 'whatsapp',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS products_featured_order_idx ON products (featured, available, sort_order);
CREATE INDEX IF NOT EXISTS categories_active_order_idx ON categories (is_active, sort_order);
