-- Consolidate 24 overlapping categories into 16 balanced aisles and fix miscategorized products.
-- Safe and idempotent: updates references before deleting the 8 merged category IDs.

INSERT INTO categories (id, name, description, image, sort_order, is_active, updated_at) VALUES
  ('fresh-produce', 'Fresh Produce', 'Daily fruits, vegetables, salad boxes, and fresh greens', 'local:cat-fresh-produce.webp', 10, 1, datetime('now')),
  ('dairy-bakery', 'Dairy, Cheese & Eggs', 'Milk, yogurt, labneh, cheese, cream, butter, and farm eggs', 'local:cat-dairy-bakery.webp', 20, 1, datetime('now')),
  ('bakery-cakes', 'Bakery & Cakes', 'Fresh bread, buns, tortillas, croissants, pastries, and cakes', 'local:cat-bakery-cakes.webp', 30, 1, datetime('now')),
  ('frozen-meats', 'Frozen, Meat & Ice Cream', 'Frozen chicken, burgers, fries, vegetables, seafood, and ice cream', 'local:cat-frozen-meats.webp', 40, 1, datetime('now')),
  ('beverages', 'Water, Juices & Soft Drinks', 'Mineral water, sparkling sodas, juices, and cold refreshers', 'local:cat-beverages.webp', 50, 1, datetime('now')),
  ('energy-drinks', 'Energy Drinks', 'Chilled energy drinks and vitamin refreshers', 'local:cat-energy-drinks.webp', 60, 1, datetime('now')),
  ('tea-coffee', 'Tea, Coffee & Breakfast', 'Tea, coffee, honey, jams, cereals, spreads, and hot drinks', 'local:cat-tea-coffee.webp', 70, 1, datetime('now')),
  ('pantry-grains', 'Rice, Pasta & Canned', 'Basmati rice, pasta, legumes, flour, canned food, olives, and pickles', 'local:cat-pantry-grains.webp', 80, 1, datetime('now')),
  ('spices-seasonings', 'Oils, Sauces & Spices', 'Cooking oils, sauces, vinegar, spices, herbs, salt, and stocks', 'local:cat-spices-seasonings.webp', 90, 1, datetime('now')),
  ('chips-snacks', 'Chips & Nuts', 'Potato chips, corn snacks, crackers, roasted nuts, and dried fruit', 'local:cat-chips-snacks.webp', 100, 1, datetime('now')),
  ('chocolate-bars', 'Chocolate, Biscuits & Sweets', 'Chocolate bars, biscuits, wafers, cookies, candy, and gum', 'local:cat-chocolate-bars.webp', 110, 1, datetime('now')),
  ('household', 'Laundry & Cleaning', 'Laundry detergents, dish soap, bleach, and home cleaners', 'local:cat-household.webp', 120, 1, datetime('now')),
  ('kitchen-home-supplies', 'Kitchen & Home Gear', 'Paper towels, foil, food storage, cookware, and home essentials', 'local:cat-kitchen-home-supplies.webp', 130, 1, datetime('now')),
  ('baby-personal-care', 'Personal Care & Hygiene', 'Soaps, hair care, skincare, oral care, and daily hygiene', 'local:cat-baby-personal-care.webp', 140, 1, datetime('now')),
  ('baby-care', 'Baby Food & Diapers', 'Baby diapers, wipes, milk formula, and gentle baby foods', 'local:cat-baby-care.webp', 150, 1, datetime('now')),
  ('pet-supplies', 'Pet Supplies', 'Cat food, dog food, bird feed, and pet care essentials', 'local:cat-pet-supplies.webp', 160, 1, datetime('now'))
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active,
  updated_at = datetime('now');

UPDATE products SET category_id = 'frozen-meats', updated_at = datetime('now') WHERE category_id = 'ice-cream-desserts';
UPDATE products SET category_id = 'beverages', updated_at = datetime('now') WHERE category_id = 'water-mineral';
UPDATE products SET category_id = 'tea-coffee', updated_at = datetime('now') WHERE category_id = 'honey-breakfast';
UPDATE products SET category_id = 'pantry-grains', updated_at = datetime('now') WHERE category_id = 'canned-pickles';
UPDATE products SET category_id = 'spices-seasonings', updated_at = datetime('now') WHERE category_id = 'sauces-condiments';
UPDATE products SET category_id = 'chips-snacks', updated_at = datetime('now') WHERE category_id = 'nuts-dried-fruit';
UPDATE products SET category_id = 'chocolate-bars', updated_at = datetime('now') WHERE category_id IN ('snacks-sweets', 'candy-gum');

-- Verified miscategorized product corrections
UPDATE products SET category_id = 'frozen-meats', updated_at = datetime('now') WHERE id = 'bm-2338090';
UPDATE products SET category_id = 'dairy-bakery', updated_at = datetime('now') WHERE id IN ('bm-2329450', 'bm-2338205', 'bm-2437864');
UPDATE products SET category_id = 'spices-seasonings', updated_at = datetime('now') WHERE id = 'bm-2418823';
UPDATE products SET category_id = 'tea-coffee', updated_at = datetime('now') WHERE id = 'bm-2318371';
UPDATE products SET category_id = 'beverages', updated_at = datetime('now') WHERE id = 'bm-2427304';
UPDATE products SET category_id = 'household', updated_at = datetime('now') WHERE id IN ('bm-2318903', 'bm-2425292');

-- Remap any hero slide links pointing to merged categories
UPDATE hero_slides SET cta_href = '/shop?category=frozen-meats' WHERE cta_href = '/shop?category=ice-cream-desserts';
UPDATE hero_slides SET cta_href = '/shop?category=beverages' WHERE cta_href = '/shop?category=water-mineral';
UPDATE hero_slides SET cta_href = '/shop?category=tea-coffee' WHERE cta_href = '/shop?category=honey-breakfast';
UPDATE hero_slides SET cta_href = '/shop?category=pantry-grains' WHERE cta_href = '/shop?category=canned-pickles';
UPDATE hero_slides SET cta_href = '/shop?category=spices-seasonings' WHERE cta_href = '/shop?category=sauces-condiments';
UPDATE hero_slides SET cta_href = '/shop?category=chips-snacks' WHERE cta_href = '/shop?category=nuts-dried-fruit';
UPDATE hero_slides SET cta_href = '/shop?category=chocolate-bars' WHERE cta_href IN ('/shop?category=snacks-sweets', '/shop?category=candy-gum');

-- Remove merged categories (only when no products still reference them)
DELETE FROM categories
WHERE id IN (
  'ice-cream-desserts',
  'water-mineral',
  'honey-breakfast',
  'canned-pickles',
  'sauces-condiments',
  'nuts-dried-fruit',
  'snacks-sweets',
  'candy-gum'
)
AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = categories.id);

DELETE FROM products_fts;
INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
SELECT p.rowid, p.name, p.unit, p.description, COALESCE(c.name, ''), p.id
FROM products p
LEFT JOIN categories c ON c.id = p.category_id;

INSERT OR IGNORE INTO seed_markers (key) VALUES ('consolidate-16-cats-v1');
