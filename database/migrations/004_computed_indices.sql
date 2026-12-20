-- GeoWatch AI - Computed Indices Table (Phase 4)
-- Stores compressed NDVI/NDWI/NDBI arrays in PostgreSQL
-- Eliminates need to re-fetch ZIP and recompute indices for analysis

CREATE TABLE IF NOT EXISTS computed_indices (
    id SERIAL PRIMARY KEY,
    satellite_image_id INTEGER REFERENCES satellite_images(id) ON DELETE CASCADE,
    region_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
    image_id VARCHAR(255) NOT NULL,
    index_name VARCHAR(50) NOT NULL,
    
    -- Compressed array data (zstd compressed bytes)
    index_data BYTEA NOT NULL,
    array_shape VARCHAR(50) NOT NULL,       -- e.g. "10980,10980"
    array_dtype VARCHAR(20) NOT NULL,       -- e.g. "float32"
    compressed_size BIGINT,
    uncompressed_size BIGINT,
    
    -- Statistics (pre-computed for quick queries)
    min_value DECIMAL(10, 6),
    max_value DECIMAL(10, 6),
    mean_value DECIMAL(10, 6),
    std_value DECIMAL(10, 6),
    
    -- Metadata
    bounds JSONB,                           -- geographic bounds
    metadata JSONB,
    
    -- Tracking
    computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Ensure one entry per image per index type
    UNIQUE(image_id, index_name)
);

-- Fast lookups for change detection
CREATE INDEX idx_computed_indices_image_id ON computed_indices(image_id);
CREATE INDEX idx_computed_indices_region_id ON computed_indices(region_id);
CREATE INDEX idx_computed_indices_lookup ON computed_indices(image_id, index_name);

-- Store image bounds separately for quick geographic queries
CREATE TABLE IF NOT EXISTS image_bounds (
    id SERIAL PRIMARY KEY,
    image_id VARCHAR(255) UNIQUE NOT NULL,
    left_bound DECIMAL(10, 6),
    bottom_bound DECIMAL(10, 6),
    right_bound DECIMAL(10, 6),
    top_bound DECIMAL(10, 6),
    crs VARCHAR(20) DEFAULT 'EPSG:4326',
    width INTEGER,
    height INTEGER,
    pixel_size_m DECIMAL(5, 2) DEFAULT 10.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_image_bounds_image_id ON image_bounds(image_id);
CREATE INDEX idx_image_bounds_spatial ON image_bounds 
    USING GIST(ST_MakeEnvelope(left_bound, bottom_bound, right_bound, top_bound, 4326));
