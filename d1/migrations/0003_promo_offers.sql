-- Bitaco Market homepage promo offer cards (editable from /admin)
CREATE TABLE IF NOT EXISTS promo_offers (
  id TEXT PRIMARY KEY,
  eyebrow TEXT NOT NULL DEFAULT '',
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  custom_title TEXT NOT NULL DEFAULT '',
  cta_label TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT 'lime',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS promo_offers_order_idx ON promo_offers (sort_order, id);

INSERT OR IGNORE INTO promo_offers (
  id, eyebrow, product_id, custom_title, cta_label, accent_color, sort_order, is_active
)
SELECT
  'fresh-picks-pomegranates',
  'Fresh picks',
  p.id,
  '',
  'Shop now',
  'lime',
  10,
  1
FROM products p
WHERE p.id = 'kurdish-pomegranates';

INSERT OR IGNORE INTO promo_offers (
  id, eyebrow, product_id, custom_title, cta_label, accent_color, sort_order, is_active
)
SELECT
  'market-favorite-apples',
  'Market favorite',
  p.id,
  '',
  'Shop now',
  'lime',
  20,
  1
FROM products p
WHERE p.id = 'red-gala-apples';
