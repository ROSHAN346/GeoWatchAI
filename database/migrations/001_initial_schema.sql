-- GeoWatch AI Database Schema
-- PostgreSQL + PostGIS

-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Regions table
CREATE TABLE IF NOT EXISTS regions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    coordinates GEOMETRY(POLYGON, 4326),
    area DECIMAL(10, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_regions_user_id ON regions(user_id);
CREATE INDEX idx_regions_coordinates ON regions USING GIST(coordinates);

-- Satellite images table
CREATE TABLE IF NOT EXISTS satellite_images (
    id SERIAL PRIMARY KEY,
    region_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
    image_id VARCHAR(255) UNIQUE NOT NULL,
    date DATE NOT NULL,
    cloud_cover DECIMAL(5, 2),
    download_url TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_satellite_images_region_id ON satellite_images(region_id);
CREATE INDEX idx_satellite_images_date ON satellite_images(date);

-- Changes table
CREATE TABLE IF NOT EXISTS changes (
    id SERIAL PRIMARY KEY,
    region_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
    previous_image_id INTEGER REFERENCES satellite_images(id),
    current_image_id INTEGER REFERENCES satellite_images(id),
    vegetation_change DECIMAL(10, 2),
    water_change DECIMAL(10, 2),
    urban_change DECIMAL(10, 2),
    severity VARCHAR(50),
    geometry GEOMETRY(MULTIPOLYGON, 4326),
    detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_changes_region_id ON changes(region_id);
CREATE INDEX idx_changes_severity ON changes(severity);
CREATE INDEX idx_changes_detected_at ON changes(detected_at);

-- Reports table
CREATE TABLE IF NOT EXISTS reports (
    id SERIAL PRIMARY KEY,
    region_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
    change_id INTEGER REFERENCES changes(id) ON DELETE SET NULL,
    title VARCHAR(500) NOT NULL,
    summary TEXT,
    content TEXT,
    risk_level VARCHAR(50),
    recommendations JSONB,
    file_url TEXT,
    generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_reports_region_id ON reports(region_id);
CREATE INDEX idx_reports_generated_at ON reports(generated_at);

-- Alerts table
CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    region_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
    change_id INTEGER REFERENCES changes(id) ON DELETE SET NULL,
    type VARCHAR(100),
    severity VARCHAR(50),
    message TEXT,
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_alerts_region_id ON alerts(region_id);
CREATE INDEX idx_alerts_severity ON alerts(severity);
CREATE INDEX idx_alerts_read ON alerts(read);

-- Weather records table
CREATE TABLE IF NOT EXISTS weather_records (
    id SERIAL PRIMARY KEY,
    region_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    temperature DECIMAL(5, 2),
    rainfall DECIMAL(10, 2),
    humidity DECIMAL(5, 2),
    wind_speed DECIMAL(5, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_weather_records_region_id ON weather_records(region_id);
CREATE INDEX idx_weather_records_date ON weather_records(date);

-- Insert default admin user (password: admin123)
INSERT INTO users (email, password_hash, name, role) VALUES 
('admin@geowatch.ai', '$2a$10$ApyumX9DDGaEDRyDrjfhvumFpEJ1lPzQ4ywocqs5Yosy31JZgXsV6', 'Admin', 'admin')
ON CONFLICT (email) DO NOTHING;