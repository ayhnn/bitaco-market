-- Rename legacy catalog product IDs and image keys to bm-* safely with foreign keys enabled.
-- Order: insert new rows -> repoint promo_offers -> delete old rows -> update stored order JSON -> refresh FTS.

INSERT OR IGNORE INTO products (
  id, category_id, name, unit, price_iqd, original_price_iqd,
  description, image, available, stock_quantity, featured, sort_order,
  variants_json, created_at, updated_at
)
SELECT
  'bm-' || substr(id, 8),
  category_id, name, unit, price_iqd, original_price_iqd,
  description,
  CASE WHEN image LIKE 'products/lezzoo-%' THEN replace(image, 'products/lezzoo-', 'products/bm-') ELSE image END,
  available, stock_quantity, featured, sort_order,
  variants_json, created_at, updated_at
FROM products
WHERE id LIKE 'lezzoo-%';

UPDATE promo_offers
SET product_id = 'bm-' || substr(product_id, 8)
WHERE product_id LIKE 'lezzoo-%'
  AND EXISTS (
    SELECT 1 FROM products p WHERE p.id = 'bm-' || substr(promo_offers.product_id, 8)
  );

DELETE FROM products
WHERE id LIKE 'lezzoo-%'
  AND EXISTS (
    SELECT 1 FROM products p WHERE p.id = 'bm-' || substr(products.id, 8)
  );

UPDATE products
SET image = replace(image, 'products/lezzoo-', 'products/bm-')
WHERE image LIKE 'products/lezzoo-%';

UPDATE orders
SET items_json = replace(items_json, '"lezzoo-', '"bm-')
WHERE items_json LIKE '%"lezzoo-%';

UPDATE order_stock_deductions
SET items_json = replace(items_json, '"lezzoo-', '"bm-')
WHERE items_json LIKE '%"lezzoo-%';

DELETE FROM products_fts;
INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
SELECT p.rowid, p.name, p.unit, p.description, COALESCE(c.name, ''), p.id
FROM products p
LEFT JOIN categories c ON c.id = p.category_id;

INSERT OR IGNORE INTO seed_markers (key) VALUES ('rename-bm-ids-v1');
