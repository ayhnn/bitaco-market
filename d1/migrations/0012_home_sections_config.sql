-- Store configurable homepage shelves and discovery sections JSON on store_settings.
ALTER TABLE store_settings ADD COLUMN home_sections_json TEXT NOT NULL DEFAULT '{}';
