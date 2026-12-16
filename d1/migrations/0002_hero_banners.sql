-- Hero carousel banners table and initial slides for Bitaco Market

CREATE TABLE IF NOT EXISTS hero_slides (
  id TEXT PRIMARY KEY,
  badge_text TEXT NOT NULL DEFAULT '',
  title_top TEXT NOT NULL,
  title_accent TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  cta_label TEXT NOT NULL DEFAULT 'Shop now',
  cta_href TEXT NOT NULL DEFAULT '/shop',
  image TEXT NOT NULL DEFAULT 'local:hero-basket.jpg',
  accent_color TEXT NOT NULL DEFAULT 'lime',
  overlay_strength TEXT NOT NULL DEFAULT 'medium',
  text_align TEXT NOT NULL DEFAULT 'start',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  starts_at TEXT,
  ends_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS hero_slides_order_idx ON hero_slides (sort_order, id);

INSERT OR IGNORE INTO hero_slides (
  id, badge_text, title_top, title_accent, subtitle, cta_label, cta_href,
  image, accent_color, overlay_strength, text_align, sort_order, is_active, starts_at, ends_at
) VALUES
  (
    'fresh-products-better-life',
    'Same-day Duhok delivery',
    'Fresh Products',
    'Better Life',
    'Good food, fresh produce, and daily essentials delivered to your door.',
    'Shop now',
    '/shop',
    'local:hero-basket.jpg',
    'lime',
    'medium',
    'start',
    10,
    1,
    NULL,
    NULL
  ),
  (
    'duhok-daily-harvest',
    'Picked every morning',
    'Duhok Market',
    'Daily Harvest',
    'Seasonal fruits, mountain tomatoes, and crisp greens ready today.',
    'Fresh produce',
    '/shop?category=fresh-produce',
    'local:hero-market.jpg',
    'lime',
    'medium',
    'start',
    20,
    1,
    NULL,
    NULL
  ),
  (
    'pantry-home-fast-delivery',
    'Cash on delivery',
    'Pantry & Home',
    'Delivered Fast',
    'Basmati rice, olive oil, bakery staples, and household care in one order.',
    'Browse staples',
    '/shop?category=pantry-grains',
    'local:hero-basket.jpg',
    'amber',
    'medium',
    'start',
    30,
    1,
    NULL,
    NULL
  );
