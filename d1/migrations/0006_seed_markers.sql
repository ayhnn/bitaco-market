-- Bitaco Market D1 Migration 0006: Seed Markers Tracking

CREATE TABLE IF NOT EXISTS seed_markers (
  key TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);
