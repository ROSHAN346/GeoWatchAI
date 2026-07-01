-- GeoWatch AI - Spectral Indices Table (Phase 4)
-- Stores NDVI, NDWI, NDBI computation results per satellite image

CREATE TABLE IF NOT EXISTS spectral_indices (
    id SERIAL PRIMARY KEY,
    satellite_image_id INTEGER REFERENCES satellite_images(id) ON DELETE CASCADE,
    region_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
    image_id VARCHAR(255) NOT NULL,
    index_name VARCHAR(50) NOT NULL,
    min_value DECIMAL(10, 6),
    max_value DECIMAL(10, 6),
    mean_value DECIMAL(10, 6),
    std_value DECIMAL(10, 6),
    tile_url TEXT,
    tile_storage VARCHAR(50) DEFAULT 'local',
    metadata JSONB,
    computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_spectral_indices_image_id ON spectral_indices(satellite_image_id);
CREATE INDEX idx_spectral_indices_region_id ON spectral_indices(region_id);
CREATE INDEX idx_spectral_indices_image_id_name ON spectral_indices(image_id, index_name);
