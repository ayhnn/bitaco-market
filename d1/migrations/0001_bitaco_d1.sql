-- Cloudflare D1 schema and clean 20-product catalog seed for Bitaco Market

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  price_iqd INTEGER NOT NULL CHECK (price_iqd >= 0),
  original_price_iqd INTEGER CHECK (original_price_iqd IS NULL OR original_price_iqd >= price_iqd),
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  available INTEGER NOT NULL DEFAULT 1,
  stock_quantity INTEGER CHECK (stock_quantity IS NULL OR stock_quantity >= 0),
  featured INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS products_category_id_idx ON products (category_id);
CREATE INDEX IF NOT EXISTS products_catalog_order_idx ON products (sort_order, name);

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  whatsapp_number TEXT NOT NULL DEFAULT '9647507932851',
  delivery_fee_iqd INTEGER CHECK (delivery_fee_iqd IS NULL OR delivery_fee_iqd >= 0),
  delivery_zones TEXT NOT NULL DEFAULT 'Duhok city neighborhoods',
  minimum_order_iqd INTEGER NOT NULL DEFAULT 0 CHECK (minimum_order_iqd >= 0),
  delivery_window TEXT NOT NULL DEFAULT 'Same-day local delivery',
  store_phone TEXT NOT NULL DEFAULT '+964 750 793 2851',
  store_address TEXT NOT NULL DEFAULT 'Duhok, Kurdistan Region, Iraq',
  opening_hours TEXT NOT NULL DEFAULT 'Daily, 8:00 AM - 11:00 PM',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Replace any existing catalog rows with the curated 20-product catalog
DELETE FROM products;
DELETE FROM categories;

INSERT INTO categories (id, name, description, image, sort_order, is_active) VALUES
  ('fresh-produce', 'Fresh Produce', 'Daily picked seasonal fruits and vegetables', 'local:prod-pomegranates.jpg', 10, 1),
  ('pantry-grains', 'Pantry & Grains', 'Basmati rice, olive oil, and everyday staples', 'local:prod-olive-oil.jpg', 20, 1),
  ('dairy-bakery', 'Dairy & Bakery', 'Strained labneh, fresh eggs, cheese, and warm morning samoon', 'local:prod-samoon.jpg', 30, 1),
  ('beverages', 'Beverages', 'Ceylon black tea and cardamom-roast coffee', 'local:prod-tea.jpg', 40, 1),
  ('household', 'Household', 'Kitchen cleaning and daily home essentials', 'local:prod-paper-towels.jpg', 50, 1);

INSERT INTO products (id, category_id, name, unit, price_iqd, original_price_iqd, description, image, available, stock_quantity, featured, sort_order) VALUES
  ('duhok-mountain-tomatoes', 'fresh-produce', 'Duhok Mountain Tomatoes', '1 kg', 1500, NULL, 'Sun-ripened vine tomatoes, firm and sweet for daily salads and stews.', 'local:prod-tomatoes.jpg', 1, 42, 1, 10),
  ('kurdish-pomegranates', 'fresh-produce', 'Kurdish Pomegranates', '1 kg', 3500, 4250, 'Ruby-red seasonal pomegranates bursting with crisp, sweet-tart seeds.', 'local:prod-pomegranates.jpg', 1, 28, 1, 20),
  ('crisp-green-cucumbers', 'fresh-produce', 'Crisp Green Cucumbers', '1 kg', 1250, NULL, 'Tender, thin-skinned cucumbers ideal for fresh salads and yogurt dips.', 'local:prod-cucumbers.jpg', 1, 55, 0, 30),
  ('red-gala-apples', 'fresh-produce', 'Crisp Red Gala Apples', '1 kg', 2500, 3000, 'Sweet, crunchy red apples washed and packed fresh for everyday snacking.', 'local:prod-red-apples.jpg', 1, 36, 1, 35),
  ('fresh-romaine-lettuce', 'fresh-produce', 'Fresh Romaine Lettuce', '1 head', 1000, NULL, 'Crisp green romaine hearts harvested fresh for crunchy salads and wraps.', 'local:prod-romaine-lettuce.jpg', 1, 30, 0, 38),
  ('fresh-salad-veggie-box', 'fresh-produce', 'Fresh Salad Vegetable Box', '1.5 kg', 4500, 5250, 'Assorted red and yellow bell peppers, cucumbers, tomatoes, and greens.', 'local:prod-bell-peppers.jpg', 1, 18, 1, 39),
  ('long-grain-basmati-rice', 'pantry-grains', 'Long-Grain Basmati Rice', '5 kg', 11500, 13000, 'Aromatic extra-long basmati grains that steam fluffy and separate every time.', 'local:prod-rice.jpg', 1, 24, 1, 40),
  ('cold-pressed-olive-oil', 'pantry-grains', 'Cold-Pressed Olive Oil', '1 L', 14000, NULL, 'Smooth extra-virgin olive oil suited for mezze, salads, and everyday cooking.', 'local:prod-olive-oil.jpg', 1, 18, 1, 50),
  ('red-split-lentils', 'pantry-grains', 'Red Split Lentils', '1 kg', 2750, NULL, 'Cleaned, quick-cooking red lentils for comforting traditional lentil soup.', 'local:prod-lentils.jpg', 1, 45, 0, 60),
  ('dried-white-chickpeas', 'pantry-grains', 'Dried White Chickpeas', '1 kg', 3000, NULL, 'Creamy whole chickpeas ideal for homemade hummus, stews, and salads.', 'local:prod-white-chickpeas.jpg', 1, 32, 0, 65),
  ('mountain-wildflower-honey', 'pantry-grains', 'Raw Mountain Wildflower Honey', '340 g', 12000, 14000, 'Pure golden wildflower honey harvested from northern mountain pastures.', 'local:prod-mountain-honey.jpg', 1, 14, 1, 68),
  ('thick-natural-labneh', 'dairy-bakery', 'Thick Natural Labneh', '500 g', 3000, NULL, 'Rich, creamy strained yogurt ready to serve with olive oil and zaatar.', 'local:prod-labneh.jpg', 1, 22, 1, 70),
  ('fresh-samoon-bread', 'dairy-bakery', 'Fresh Samoon Bread', '6 pcs', 1000, NULL, 'Golden diamond-shaped Iraqi flatbread baked fresh each morning.', 'local:prod-samoon.jpg', 1, 60, 0, 80),
  ('farm-fresh-brown-eggs', 'dairy-bakery', 'Farm Fresh Brown Eggs', '12 pcs', 3750, NULL, 'Free-range brown eggs selected daily for breakfast and baking.', 'local:prod-brown-eggs.jpg', 1, 34, 1, 85),
  ('fresh-halloumi-cheese', 'dairy-bakery', 'Fresh White Halloumi Cheese', '400 g', 4500, NULL, 'Firm, lightly brined white cheese ready for grilling or breakfast plates.', 'local:prod-halloumi-cheese.jpg', 1, 16, 0, 88),
  ('full-cream-fresh-milk', 'dairy-bakery', 'Fresh Full-Cream Milk', '1 L', 2250, NULL, 'Rich, cold-filtered whole cow milk bottled fresh for tea, coffee, and cereals.', 'local:prod-fresh-milk.jpg', 1, 26, 0, 89),
  ('ceylon-black-tea', 'beverages', 'Ceylon Loose-Leaf Black Tea', '500 g', 6500, 7500, 'Full-bodied amber black tea leaves crafted for fragrant daily istikan pours.', 'local:prod-tea.jpg', 1, 27, 1, 90),
  ('cardamom-arabic-coffee', 'beverages', 'Cardamom Arabic Coffee', '250 g', 5500, NULL, 'Finely ground dark-roast coffee blended with aromatic green cardamom.', 'local:prod-coffee.jpg', 1, 20, 0, 100),
  ('lemon-dishwashing-liquid', 'household', 'Lemon Dishwashing Liquid', '1 L', 2500, NULL, 'Concentrated grease-cutting dish soap with a fresh citrus finish.', 'local:prod-dish-soap.jpg', 1, 34, 0, 110),
  ('kitchen-paper-towels', 'household', '2-Ply Kitchen Paper Towels', '6 rolls', 4500, NULL, 'Strong, absorbent embossed rolls built for everyday kitchen cleanup.', 'local:prod-paper-towels.jpg', 1, 25, 0, 120);

INSERT OR IGNORE INTO store_settings (id) VALUES (1);
