-- GeoWatch AI - Phase 5: Change Detection Schema Updates
-- Adds weather_context column and change detection indexes

-- Add weather_context JSONB column to changes table
ALTER TABLE changes ADD COLUMN IF NOT EXISTS weather_context JSONB;

-- Add details column for area_km2, percent_changed, etc.
ALTER TABLE changes ADD COLUMN IF NOT EXISTS details JSONB;

-- Index for image pair lookups (before/after comparison)
CREATE INDEX IF NOT EXISTS idx_changes_image_pair
    ON changes(previous_image_id, current_image_id);

-- Index for weather_context queries
CREATE INDEX IF NOT EXISTS idx_changes_weather_context
    ON changes USING GIN(weather_context);

-- Ensure severity index covers common query patterns
CREATE INDEX IF NOT EXISTS idx_changes_region_severity
    ON changes(region_id, severity);

CREATE INDEX IF NOT EXISTS idx_changes_region_date
    ON changes(region_id, detected_at DESC);
