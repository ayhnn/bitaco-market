-- Bitaco Market D1 Migration 0005: Idempotent Order Stock Deductions

CREATE TABLE IF NOT EXISTS order_stock_deductions (
  order_key TEXT PRIMARY KEY,
  order_code TEXT NOT NULL,
  items_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS order_stock_deductions_created_at_idx
  ON order_stock_deductions (created_at);
