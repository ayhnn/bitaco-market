-- Bitaco Market D1 Migration 0004: Product Variants & Store Delivery Controls

ALTER TABLE products ADD COLUMN variants_json TEXT NOT NULL DEFAULT '[]';

ALTER TABLE store_settings ADD COLUMN delivery_open INTEGER NOT NULL DEFAULT 1;
ALTER TABLE store_settings ADD COLUMN delivery_closed_note TEXT NOT NULL DEFAULT '';
ALTER TABLE store_settings ADD COLUMN free_delivery_threshold_iqd INTEGER CHECK (free_delivery_threshold_iqd IS NULL OR free_delivery_threshold_iqd >= 0);
