-- GeoWatch AI Seed Data
-- Insert demo regions, changes, alerts, reports for user_id = 1 (admin)

-- Demo Regions
INSERT INTO regions (user_id, name, coordinates, area) VALUES
(1, 'Western Ghats', ST_GeomFromText('POLYGON((73.0 8.0, 77.5 8.0, 77.5 15.0, 73.0 15.0, 73.0 8.0))', 4326), 160000),
(1, 'Sundarbans Delta', ST_GeomFromText('POLYGON((88.0 21.0, 92.0 21.0, 92.0 22.5, 88.0 22.5, 88.0 21.0))', 4326), 10000),
(1, 'Thar Desert', ST_GeomFromText('POLYGON((68.0 24.0, 76.0 24.0, 76.0 30.0, 68.0 30.0, 68.0 24.0))', 4326), 200000),
(1, 'Kaziranga Reserve', ST_GeomFromText('POLYGON((92.5 26.0, 93.5 26.0, 93.5 27.0, 92.5 27.0, 92.5 26.0))', 4326), 1030)
ON CONFLICT DO NOTHING;

-- Demo Satellite Images
INSERT INTO satellite_images (region_id, image_id, date, cloud_cover, download_url, metadata) VALUES
(1, 'SENTINEL-2A_2024_01_15_WG', '2024-01-15', 12.5, 'https://example.com/sentinel/wg-2024-01.tif', '{"bands": ["B02","B03","B04","B08"], "resolution": 10}'),
(1, 'SENTINEL-2A_2024_06_15_WG', '2024-06-15', 8.3, 'https://example.com/sentinel/wg-2024-06.tif', '{"bands": ["B02","B03","B04","B08"], "resolution": 10}'),
(2, 'SENTINEL-2A_2024_02_10_SD', '2024-02-10', 15.0, 'https://example.com/sentinel/sd-2024-02.tif', '{"bands": ["B02","B03","B04","B08"], "resolution": 10}'),
(2, 'SENTINEL-2A_2024_07_10_SD', '2024-07-10', 20.1, 'https://example.com/sentinel/sd-2024-07.tif', '{"bands": ["B02","B03","B04","B08"], "resolution": 10}'),
(3, 'SENTINEL-2A_2024_03_20_TD', '2024-03-20', 5.2, 'https://example.com/sentinel/td-2024-03.tif', '{"bands": ["B02","B03","B04","B08"], "resolution": 10}'),
(3, 'SENTINEL-2A_2024_08_20_TD', '2024-08-20', 18.7, 'https://example.com/sentinel/td-2024-08.tif', '{"bands": ["B02","B03","B04","B08"], "resolution": 10}')
ON CONFLICT DO NOTHING;

-- Demo Changes
INSERT INTO changes (region_id, previous_image_id, current_image_id, vegetation_change, water_change, urban_change, severity) VALUES
(1, 1, 2, -12.5, 3.2, 2.1, 'MEDIUM'),
(2, 3, 4, -5.8, -15.3, 1.0, 'HIGH'),
(3, 5, 6, 8.2, -2.1, 4.5, 'LOW');

-- Demo Alerts
INSERT INTO alerts (region_id, change_id, type, severity, message, read) VALUES
(1, 1, 'Deforestation', 'MEDIUM', 'Vegetation cover decreased by 12.5% in Western Ghats over 5 months. Possible logging activity detected.', false),
(2, 2, 'Coastal Erosion', 'HIGH', 'Water body shrinkage of 15.3% detected in Sundarbans Delta. Tidal patterns shifting.', false),
(3, 3, 'Desertification Risk', 'LOW', 'Vegetation increase of 8.2% in Thar Desert region. Positive trend from monsoon rains.', true),
(1, 1, 'Alert: NDVI Drop', 'HIGH', 'NDVI values dropped below 0.3 threshold in Western Ghats. Recommend ground survey.', false),
(2, 2, 'Flood Risk', 'CRITICAL', 'Water level rise of 15.3% in Sundarbans Delta combined with high rainfall forecast.', false);

-- Demo Reports
INSERT INTO reports (region_id, change_id, title, summary, content, risk_level, recommendations) VALUES
(1, 1, 'Western Ghats Vegetation Analysis Q1 2024', 'Significant deforestation detected in the southern corridor of Western Ghats. 12.5% vegetation loss observed between January and June 2024.', '## Vegetation Analysis\n\n### Findings\n- NDVI decreased from 0.65 to 0.57\n- Primary driver: logging activity\n- Secondary driver: road construction\n\n### Recommendations\n1. Deploy ground survey teams\n2. Cross-reference with logging permits\n3. Monitor monthly via Sentinel-2', 'HIGH', '["Deploy ground survey team", "Cross-reference with logging permits", "Monthly Sentinel-2 monitoring"]'),
(2, 2, 'Sundarbans Delta Coastal Erosion Report', 'Alarming rate of coastal erosion detected in Sundarbans Delta. Water body area reduced by 15.3% indicating significant sediment displacement.', '## Coastal Erosion Analysis\n\n### Findings\n- Water body area decreased 15.3%\n- Sediment load detected at 3.2 g/L\n- Tidal range shifting by 0.5km\n\n### Impact\n- Threatens local fishing communities\n- Mangrove habitat at risk\n\n### Recommendations\n1. Install tidal monitoring stations\n2. Coordinate with coastal management\n3. Weekly monitoring', 'CRITICAL', '["Install tidal monitoring stations", "Coordinate with coastal management", "Weekly monitoring"]'),
(3, 3, 'Thar Desert Vegetation Recovery Report', 'Positive vegetation growth detected in Thar Desert region. 8.2% increase attributed to improved monsoon patterns.', '## Vegetation Recovery\n\n### Findings\n- NDVI improved from 0.12 to 0.13\n- Monsoon rainfall above average\n- No major drought events\n\n### Outlook\n- Positive trend expected to continue\n- Potential for sustainable agriculture expansion', 'LOW', '["Continue monitoring rainfall patterns", "Assess agricultural potential"]');