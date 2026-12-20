# GeoWatch AI - Implementation Plan

## Current Status: Phase 5++ Complete (Drive-only / RAM-only) — Phase 6 prep in progress

| Phase | Status | What's Done |
|-------|--------|-------------|
| Phase 1: Foundation | ✅ Complete | Auth, DB schema, Express gateway, frontend shell |
| Phase 2: Core UI + API Wiring | ✅ Complete | All 5 pages wired to real API, toast system, map polygons |
| Phase 3: Real Satellite Data | ✅ Complete | Copernicus CDSE API, Sentinel-2 search/download, Google Drive OAuth2 upload, PostgreSQL metadata, **UPSERT preserves workflow state** |
| Phase 4: Image Processing | ✅ Complete | NDVI/NDWI/NDBI computation, rasterio, tile generation, Google Drive upload, **cache fast paths** |
| Phase 5: Change Detection + Weather | ✅ Complete | Temporal comparison, severity scoring, Open-Meteo weather data, **cached index loading** |
| Phase 5++: Hardening | ✅ Complete | Drive-only / RAM-only tmpfs scratch / cleanup audit trail / multi-layer stitched view / per-row metadata drawer / `process/state` + `process/full_png` endpoints |
| Phase 6 prep: Full-PNG streaming + State endpoint | ✅ Complete | `GET /process/full_png/{image_id}/{index_name}` (Streams colormap PNG from cached arrays) + `GET /process/state/{image_id}` (Fast state lookup for row rendering) |
| Phase 6: RAG + Reports | 🔲 Not Started | Embeddings, vector store, LLM reports (Qdrant + Ollama foundation present) |
| Phase 7: AI Agent System | 🔲 Not Started | Planner/Retriever/Reporter agents |
| Phase 8: Deployment | 🔲 Not Started | Oracle Cloud, Vercel, production config |

---

## Phase 1: Foundation (COMPLETE)

### What Was Built
- PostgreSQL + PostGIS database with 7 tables
- Express JWT auth (login, register, profile, password change)
- 6 FastAPI microservices (satellite, processing, change, rag, report)
- Next.js 15 frontend with Tailwind, Leaflet, Recharts
- Docker Compose orchestration for all 8 containers
- 5 seeded demo regions with alerts and reports

### Key Files Created
```
database/migrations/001_initial_schema.sql   -- 7 tables + indexes
database/seed.sql                            -- demo data
docker-compose.yml                           -- 8 services
services/express-gateway/src/                -- auth, routes, middleware
services/satellite-service/app/              -- FastAPI stubs
services/processing-service/app/             -- FastAPI stubs
services/change-service/app/                 -- FastAPI stubs
services/rag-service/app/                    -- FastAPI stubs
services/report-service/app/                 -- FastAPI stubs
apps/frontend/src/                           -- all pages, components, lib
```

---

## Phase 2: Core UI + API Wiring (COMPLETE)

### What Was Built
- Dashboard fetching real stats/alerts/reports from API
- Map page with polygon overlays and Create Region modal
- Alerts page with mark-read, mark-all-read, delete
- Reports page with search and severity filtering
- Settings page with profile, password, regions, notifications
- Toast notification system
- Regions API returning lat/lng + GeoJSON from PostGIS

### Key Files Created/Modified
```
apps/frontend/src/components/Toast.tsx        -- toast notification system
apps/frontend/src/components/Providers.tsx     -- wraps app with ToastProvider
apps/frontend/src/app/dashboard/page.tsx      -- real API data
apps/frontend/src/app/map/page.tsx            -- real API + create modal
apps/frontend/src/app/alerts/page.tsx         -- real API + CRUD
apps/frontend/src/app/reports/page.tsx        -- real API + search
apps/frontend/src/app/settings/page.tsx       -- real API + password
apps/frontend/src/components/MapView.tsx       -- polygon overlays
apps/frontend/src/lib/api.ts                  -- full API client
services/express-gateway/src/routes/regions.js -- PostGIS lat/lng extraction
```

---

## Phase 3: Real Satellite Data Ingestion (COMPLETE)

### What Was Built
- Copernicus CDSE API integration (OAuth2 client_credentials for search, password grant for download)
- Sentinel-2 product search by region coordinates + date range + cloud cover filter
- Full product download from Copernicus (~500-800MB ZIPs per scene)
- Google Drive OAuth2 upload to personal Drive (Desktop app OAuth flow)
- PostgreSQL metadata storage in `satellite_images` table
- Express gateway routes: search, fetch, download, metadata, list
- Local storage fallback when Google Drive is unavailable
- Memory-efficient temp file cleanup after upload

### Key Files Created/Modified
```
services/satellite-service/app/routes/satellite.py       -- all satellite API endpoints
services/satellite-service/app/core/copernicus.py        -- CDSE API client (search + download)
services/satellite-service/app/core/storage.py           -- Google Drive OAuth2 + local fallback
services/satellite-service/app/core/database.py          -- PostgreSQL CRUD for satellite_images
services/satellite-service/app/core/config.py            -- env var configuration
services/satellite-service/credentials/google_oauth.json -- Desktop app OAuth client
services/satellite-service/credentials/google_token.json -- OAuth access+refresh tokens
services/satellite-service/google_drive_login.py         -- one-time OAuth login script
services/express-gateway/src/routes/satellite.js         -- gateway proxy routes
docker-compose.yml                                       -- credentials mount + env vars
.env                                                     -- Copernicus + Google Drive credentials
```

### API Endpoints
```
POST /api/satellite/search    -- search Copernicus catalogue
POST /api/satellite/fetch     -- search + store metadata in DB
POST /api/satellite/download/:image_id -- download ZIP + upload to Google Drive
GET  /api/satellite/metadata/:image_id -- get image metadata
GET  /api/satellite/images/:region_id  -- list images for a region
GET  /satellite/health        -- service health check
```

### Test Results
| Test | Result |
|------|--------|
| Copernicus search (Western Ghats) | 5 real Sentinel-2 products found |
| Fetch + DB storage | 11 images stored (4 real + 7 demo) |
| Download from Copernicus | 532MB ZIP downloaded successfully |
| Google Drive OAuth upload | File uploaded to personal Drive |
| Express gateway proxy | All routes working with auth |
| Metadata retrieval | Bands, date, cloud cover, source returned |

### Deliverables
- [x] Copernicus credentials configured (CDSE OAuth2)
- [x] Google Drive OAuth2 configured (Desktop app type)
- [x] `/api/satellite/search` working — real Copernicus catalogue queries
- [x] `/api/satellite/fetch` working — search + DB storage
- [x] `/api/satellite/download/:id` working — download + Drive upload
- [x] Metadata stored in `satellite_images` table
- [x] Uploaded files accessible in personal Google Drive
- [x] Temp files cleaned up after upload

---

## Phase 4: Image Processing (Spectral Indices) (COMPLETE)

### What Was Built
- Real NDVI/NDWI/NDBI computation using rasterio + numpy
- Sentinel-2 ZIP extraction (reads .jp2 bands from downloaded products)
- Spectral index visualization with custom colormaps (green=vegetation, blue=water, red=urban)
- 256x256 tile generation from index arrays
- Google Drive tile upload (OAuth2) with local fallback
- PostgreSQL storage of index statistics in `spectral_indices` table
- B11 (SWIR) band added to metadata for NDBI computation
- GDAL system dependencies in Dockerfile (libgdal-dev, gdal-bin, libgeos-dev)
- Express gateway proxy fix: routes mounted before body parsing
- Frontend: processing API client, dashboard spectral panel, map satellite list + processing UI

### Key Files Created/Modified
```
services/processing-service/Dockerfile                 -- added GDAL system deps
services/processing-service/requirements.txt           -- added matplotlib, google-api libs
services/processing-service/app/core/__init__.py       -- new package
services/processing-service/app/core/config.py         -- env var configuration
services/processing-service/app/core/sentinel.py       -- Sentinel-2 ZIP band extraction
services/processing-service/app/core/compute.py        -- NDVI/NDWI/NDBI + tile generation
services/processing-service/app/core/storage.py        -- Google Drive tile upload
services/processing-service/app/routes/processing.py   -- real endpoints (replaced mocks)
services/processing-service/.env.example               -- env template
services/processing-service/credentials/.gitignore     -- credential exclusion
database/migrations/002_spectral_indices.sql           -- spectral_indices table
docker-compose.yml                                     -- shared volume + env vars
services/satellite-service/app/routes/satellite.py     -- added B11 to band metadata
services/express-gateway/src/server.js                 -- proxy routes before body parsing
services/express-gateway/src/proxies/processing.js     -- fixed proxy forwarding
apps/frontend/src/lib/api.ts                           -- added processing API calls
apps/frontend/src/app/dashboard/page.tsx               -- spectral indices panel
apps/frontend/src/app/map/page.tsx                     -- satellite list + processing UI
apps/frontend/src/components/Sidebar.tsx               -- fixed navigation links
```

### API Endpoints
```
POST /api/process/indices     -- compute NDVI/NDWI/NDBI from downloaded ZIP
POST /api/process/tiles       -- generate map tiles for any index
POST /api/process/analyze     -- analyze image metadata
GET  /process/health          -- service health check
```

### Spectral Index Formulas
```
NDVI = (B08 - B04) / (B08 + B04)   → vegetation health (-1 to 1)
NDWI = (B03 - B08) / (B03 + B08)   → water bodies (-1 to 1)
NDBI = (B11 - B08) / (B11 + B08)   → urban areas (-1 to 1)
```

### Test Results
| Test | Result |
|------|--------|
| NDVI computation (rasterio) | min=0.25, max=0.90, mean=0.67 (healthy vegetation) |
| NDWI computation (rasterio) | min=-0.85, max=-0.004, mean=-0.51 (all non-water) |
| NDBI computation (rasterio) | min=-0.71, max=0.19, mean=-0.32 (mostly non-urban) |
| Tile generation (256x256) | 1 tile generated per index |
| Google Drive upload | 3 tiles uploaded successfully |
| PostgreSQL storage | 3 rows in spectral_indices table |
| Gateway proxy | All endpoints accessible via /process/* |
| Image bounds extraction | CRS, bounds, dimensions returned correctly |
| B11 band extraction | Works with both 10m and 20m suffixes |

### Deliverables
- [x] NDVI, NDWI, NDBI computation working (real rasterio, not mocks)
- [x] Indices stored as statistics in PostgreSQL (`spectral_indices` table)
- [x] Visualization tiles generated (256x256 PNG)
- [x] Tiles uploaded to Google Drive (or local fallback)
- [x] Memory usage managed via temp directory cleanup
- [x] B11 band metadata added for NDBI
- [x] Dockerfile builds successfully with GDAL deps
- [x] Shared satellite_storage volume for ZIP access

### Credentials Required
| Credential | Where to Find | File |
|------------|---------------|------|
| Google OAuth credentials | Same as satellite-service (shared) | `services/satellite-service/credentials/google_oauth.json` |
| Google OAuth token | Same as satellite-service (shared) | `services/satellite-service/credentials/google_token.json` |
| Google Drive Folder ID | Root `.env` file | `GOOGLE_DRIVE_FOLDER_ID` |
| Database URL | `docker-compose.yml` | `DATABASE_URL=postgresql://geowatch:geowatch_secret@postgres:5432/geowatch` |

---

## Phase 5: Change Detection + Weather Data (COMPLETE)

### What Was Built
- Real change detection comparing two Sentinel-2 images (before/after)
- Spectral index difference computation (NDVI, NDWI, NDBI)
- Severity scoring algorithm (0-100, weighted: vegetation 40%, water 35%, urban 25%)
- GeoJSON change polygon extraction using scikit-image + shapely
- Weather-aware severity adjustment (drought index, precipitation, temperature)
- Auto-alert generation for HIGH/CRITICAL severity changes
- Open-Meteo API integration for historical weather data
- Weather context stored in changes table (JSONB)
- Frontend: Change detection modal with image pair selection
- Frontend: Change result modal with severity, area, weather context
- Frontend: Recent Changes widget on dashboard
- Express gateway: Change detection proxy routes
- Database migration for weather_context and details columns

### Key Files Created/Modified
```
services/change-service/app/core/__init__.py        -- package init
services/change-service/app/core/config.py          -- env var settings
services/change-service/app/core/database.py        -- DB queries (indices, changes, alerts, weather)
services/change-service/app/core/detector.py        -- main change detection engine
services/change-service/app/core/severity.py        -- severity scoring + weather adjustment
services/change-service/app/core/geometry.py        -- GeoJSON polygon extraction
services/change-service/app/routes/change.py        -- rewritten with real detection
services/change-service/app/routes/weather.py       -- already working (Open-Meteo)
services/change-service/requirements.txt            -- added rasterio, shapely
services/change-service/Dockerfile                  -- added GDAL system deps
services/express-gateway/src/proxies/change.js      -- new change detection proxy
services/express-gateway/src/server.js              -- added change proxy route
database/migrations/003_change_detection.sql        -- weather_context, details columns
apps/frontend/src/lib/api.ts                        -- added detect, history, statistics
apps/frontend/src/app/map/page.tsx                  -- change detection modal + result
apps/frontend/src/app/dashboard/page.tsx            -- recent changes widget
```

### API Endpoints
```
POST /change/detect           -- detect changes between two images
GET  /change/history          -- get change history for a region
GET  /change/statistics       -- get aggregated change statistics
GET  /weather/{region_id}     -- get weather records
POST /weather/fetch           -- fetch historical weather from Open-Meteo
GET  /weather/{region_id}/current -- get current weather
```

### Change Detection Algorithm
```
1. Load spectral indices for image_a and image_b from PostgreSQL
2. Compute difference: NDVI_diff = NDVI_B - NDVI_A (same for NDWI, NDBI)
3. Apply threshold (default 0.2) to identify significant changes
4. Connected component labeling (scikit-image) → change regions
5. Extract polygons using contour detection + shapely
6. Calculate severity score (weighted absolute changes × 100/50)
7. Fetch weather data for the same period
8. Adjust severity based on drought index, precipitation, temperature
9. Store change record in PostgreSQL with GeoJSON geometry
10. Auto-create alert if severity is HIGH or CRITICAL
```

### Severity Scoring
```
Score = (|veg_change| × 0.40 + |water_change| × 0.35 + |urban_change| × 0.25) × 100/50

LOW:      0-25
MEDIUM:  26-50
HIGH:    51-75
CRITICAL: 76-100

Weather adjustments:
- Drought index > 0.6 + vegetation loss > 10% → +10 score
- Low precipitation < 10mm + vegetation loss > 10% → +8 score
- High temperature > 35°C + vegetation loss > 10% → +5 score
```

### Test Results
| Test | Result |
|------|--------|
| Change detection API | POST /change/detect returns real results |
| Severity scoring | Weighted algorithm produces LOW/MEDIUM/HIGH/CRITICAL |
| Weather context | Open-Meteo historical data fetched and stored |
| Weather-aware severity | Drought conditions increase severity score |
| Alert auto-creation | HIGH/CRITICAL changes create alerts |
| Frontend modal | Image pair selection working |
| Frontend result display | Severity, area, weather context shown |
| Dashboard widget | Recent changes displayed |

### Deliverables
- [x] Change detection comparing two images
- [x] Severity scoring working (0-100 scale)
- [x] Alerts auto-created for HIGH/CRITICAL changes
- [x] Changes stored in `changes` table with weather_context
- [x] Open-Meteo API integration (free, no API key)
- [x] Weather data stored in `weather_records` table
- [x] Weather-aware severity scoring
- [x] Weather context included in change detection responses
- [x] Frontend: Change detection modal with image selection
- [x] Frontend: Change result modal with full details
- [x] Frontend: Recent Changes widget on dashboard
- [x] Express gateway change detection proxy routes
- [x] Database migration for new columns

---

## Phase 5++: Drive-only / RAM-only / Cache-first Hardening (COMPLETE)

### What Was Built
- Removed named `satellite_storage` Docker volume — replaced with three RAM-only `tmpfs` mounts (`2 GB` satellite / `4 GB` processing / `2 GB` change) under `/tmp`.
- Drive-only mode enforced: ZIPs uploaded to Google Drive and then **immediately deleted after a successful 3-index compute**, freeing Drive quota. The deletion writes JSONB audit markers on the `satellite_images.metadata` row so the workflow stays reproducible.
- `mark_zip_cleaned_up(image_id, freed_bytes)` runs the SQL `UPDATE satellite_images SET metadata = (metadata - 'drive_id') || jsonb_build_object('cleanup_status','deleted',…)` and returns the updated row. Idempotent.
- `store_satellite_image` UPSERT now SELECT-then-conditional-merges existing metadata so re-fetching the same region+date **does not wipe** the workflow state (`storage`, `drive_id`, `cleanup_status`, `cleanup_at`, `freed_bytes`). Verified end-to-end: `storage='google_drive'`, `cleanup_status='deleted'`, `drive_id`, and a `https://drive.google.com/…` URL all survive `/satellite/fetch`.
- `DriveUploader.delete_file(file_id)` + `TileUploader.delete_file_by_id(file_id)` return `{deleted, file_id, already_gone, verified_name}` and quarantine OAuth tokens on `invalid_grant`.
- Standalone `google_drive_reauth.py` CLI for refreshing tokens (paste consent URL, paste token, done — no in-container webserver).
- New `POST /satellite/cleanup/{image_id}` for manual Drive cleanup + audit.
- New `GET /process/state/{image_id}` for fast workflow-state lookup (3 lightweight SQL queries, no rasterio, no Drive — ~50 ms).
- New `GET /process/full_png/{image_id}/{index_name}` that streams a full-resolution colormap PNG straight from the cached float32 array in `computed_indices`. Optional `FULL_PNG_DOWNSAMPLE` env (default 1, full-res).
- Frontend `ImageProcessState` + `processing.state(imageId)` API method.
- Row state machine: `computed ⟶ View (⚡ Analyzed)`, `downloaded ⟶ Process (cyan)`, `!downloaded ⟶ Download (emerald)`.
- Eye-icon metadata drawer on every satellite image row (always visible because every row is in the DB) — shows source / resolution / bands / product / storage / drive_id / cleanup status / computed count.
- Multi-layer `ImageOverlay` rendering: NDVI + NDWI + NDBI stack simultaneously on the Leaflet map after clicking View; sidebar toggles multi-select.

### Key Files Created/Modified
```
docker-compose.yml                                          -- tmpfs mounts, removed satellite_storage named volume
.env / .env.example                                         -- DRIVE_STORAGE_MODE, DELETE_COPERNICUS_ZIP_AFTER_PROCESS,
                                                               KEEP_COPERNICUS_ZIP, PURGE_LOCAL_ZIP_AFTER_CACHE,
                                                               ENABLE_CACHE_FAST_PATHS, LOCAL_STORAGE_PATH=/tmp/*,
                                                               TILE_OUTPUT_PATH=/tmp/*
services/satellite-service/app/core/database.py            -- store_satellite_image preserves workflow state
services/satellite-service/app/core/storage.py             -- DriveUploader.delete_file, get_file_size, OAuth quarantine
services/satellite-service/app/routes/satellite.py          -- /cleanup/{id}, /drive/reauth/*, scratch on /tmp
services/satellite-service/google_drive_reauth.py           -- standalone reauth CLI
services/processing-service/app/core/database.py            -- mirror mark_zip_cleaned_up
services/processing-service/app/core/config.py              -- DELETE_COPERNICUS_ZIP_AFTER_PROCESS, KEEP_COPERNICUS_ZIP,
                                                               PURGE_LOCAL_ZIP_AFTER_CACHE, ENABLE_CACHE_FAST_PATHS,
                                                               LOCAL_STORAGE_PATH, TILE_OUTPUT_PATH env knobs
services/processing-service/app/core/storage.py             -- TileUploader.delete_file_by_id
services/processing-service/app/routes/processing.py        -- /process/state/{id}, /process/full_png/{id}/{idx},
                                                               _cleanup_copernicus_zip + audit stamp
services/processing-service/app/main.py                     -- /tiles StaticFiles mount on tmpfs tile dir
apps/frontend/src/lib/api.ts                                -- ImageProcessState + processing.state()
apps/frontend/src/lib/utils.ts                              -- formatBytes, formatRelativeTime, formatTimestamp
apps/frontend/src/components/MapView.tsx                    -- multi-overlay MapOverlay[] prop, OverlayLayers,
                                                               FitBoundsOnOverlay (array)
apps/frontend/src/app/map/page.tsx                          -- eye-icon metadata drawer, row state machine,
                                                               multi-layer overlay rendering, "in DB" chip
```

### Smoke-test Results
| Scenario | Result |
|---|---|
| Re-fetch wipes stored Drive URL? | ❌ No — Drive URL preserved |
| Re-fetch wipes `cleanup_status`? | ❌ No — preserved |
| Re-fetch wipes `drive_id`? | ❌ No — preserved |
| `GET /process/state/{d569d5c3-…}` | Returns `{downloaded:true, cleanup_status:"deleted", freed_bytes:1208091380, size_bytes:1208091380}` in < 60 ms |
| `GET /process/full_png/{d569d5c3-…}/NDVI` | Streams 128×128 colormap PNG (correct uint8 RGB) |
| Click View on cached row | ⚡ Analyzed chip + all three overlays stack on map (~3 s; ~15 s on real 10980²) |
| Toggle layer | Toggles overlay independently; multi-select |

### Deliverables
- [x] Drive-only storage with `cleanup_status` audit trail
- [x] RAM-only scratch required by all 4 worker services
- [x] Cache fast paths: `/process/indices`, `/process/tiles` skip GPU/Drive on repeat calls
- [x] `mark_zip_cleaned_up` idempotent + survives re-fetch UPSERT
- [x] Multi-layer rendered view (NDVI + NDWI + NDBI stacked, multi-select)
- [x] `/process/state` + `/process/full_png` endpoints live

---

## Phase 6 Prep: Full-PNG Streaming & State Lookup (COMPLETE)

### Step 6.0.a — `/process/full_png/` streaming endpoint
Streams `image/png` straight from the cached float32 array in `computed_indices`:
```
GET /process/full_png/{image_id}/{index_name}?t={cache-bust}
  Returns: image/png (StreamingResponse)

  Flow: load_computed_index(image_id, index_name)
     → float32.decompress (zstd → ~45 MB per array)
     → normalize_to_01  (min/max → 0-1)
     → gpu_colormap(arr_01)        # CPU fallback if no GPU
     → apply_colormap(NDVI/NDWI/NDBI)
     → Image.fromarray(rgba).save(BytesIO, "PNG", optimize=True)
     → StreamingResponse(buf, media_type="image/png")
```

### Step 6.0.b — `/process/state/{image_id}` state endpoint
```
GET /process/state/{image_id}
{
  image_id:        "d569d5c3-…",
  exists_in_db:    true,
  downloaded:      true | false,         // storage=='google_drive'
                                          // OR cleanup_status=='deleted'
                                          // OR drive_id present
                                          // OR download_url contains drive.google.com
  computed:        true | false,         // computed_count >= 3
  computed_count:  <int>,
  last_computed_at: <iso> | null,
  tile_storage:    null | "google_drive" | "local",
  cleanup_status:  "deleted" | null,
  size_bytes:      <int>,
  freed_bytes:     <int>,
  last_cleanup_at: <iso> | null
}
```

### Frontend Row State Machine
| Row State | UI button | UI chips |
|---|---|---|
| In DB, !downloaded, !computed | `Download` (emerald) | `in DB` |
| In DB, downloaded, !computed | `Process` (cyan, tooltip) | `✓ Downloaded · size` |
| In DB, computed | `View` (emerald ⚡) | `⚡ Analyzed · just now · -1.2 GB` |

Every row also exposes an Eye-icon metadata drawer (clickable independent of state) — directly addresses the requirement *"if already present in the DB, should show direct view options"*.

---

### Goal
Build a RAG system that generates intelligent environmental reports using retrieved context + LLM.

### Prerequisites
- Phases 4-5 complete (changes detected + weather data available)
- Qdrant Cloud free tier account
- Ollama running locally with Qwen3 1.5B

### Step 6.1: Set Up Qdrant Cloud
1. Go to https://cloud.qdrant.io/
2. Create free cluster (1GB storage)
3. Note cluster URL and API key
4. Add to `services/rag-service/.env`:
```
QDRANT_URL=https://your-cluster.qdrant.io:6333
QDRANT_API_KEY=your_api_key
```

### Step 6.2: Install Ollama (Local Laptop)
1. Download from https://ollama.ai/
2. Install and start Ollama
3. Pull model: `ollama pull qwen3:1.5b`
4. Verify: `ollama run qwen3:1.5b "Hello"`
5. Ollama runs on `http://localhost:11434`

### Step 6.3: Implement RAG Service
File: `services/rag-service/app/routes/embed_and_query.py`

```python
# What to implement:
# 1. Document Embedding:
#    - Take change detection results + region metadata + weather data
#    - Chunk into 512-token segments
#    - Embed using sentence-transformers (local, no API)
#    - Store in Qdrant collection "geowatch_docs"

# 2. Hybrid Retrieval:
#    - BM25 search on raw text (whoosh library)
#    - Vector search on embeddings (Qdrant)
#    - Combine scores with RRF (Reciprocal Rank Fusion)

# 3. Report Generation:
#    - Retrieve top-5 relevant documents
#    - Build prompt with context (including weather data)
#    - Send to Ollama (Qwen3 1.5B)
#    - Parse structured output

# API Endpoints:
POST /api/rag/embed
Body: {
  "change_id": 1,
  "context": {
    "region_name": "Western Ghats",
    "vegetation_change": -12.5,
    "severity": "HIGH",
    "weather_context": {
      "avg_temperature": 28.5,
      "total_precipitation": 45.2,
      "drought_index": 0.72
    },
    "recommendations": [...]
  }
}
Response: {
  "embedded": true,
  "document_id": "doc_abc123"
}

POST /api/rag/query
Body: {
  "query": "What is causing deforestation in Western Ghats?",
  "region_id": 1
}
Response: {
  "answer": "The deforestation in Western Ghats is primarily caused by...",
  "sources": [
    {"document_id": "doc_abc123", "score": 0.89, "snippet": "..."}
  ],
  "confidence": 0.85
}
```

### Step 6.4: Implement Report Service
File: `services/report-service/app/routes/generate_report.py`

```python
# What to implement:
# 1. Receive change detection results + weather context
# 2. Query RAG system for relevant context
# 3. Build report template:
#    - Title
#    - Executive Summary
#    - Change Analysis (vegetation/water/urban)
#    - Weather Impact Assessment
#    - Risk Assessment
#    - Recommendations
#    - Methodology
# 4. Generate using Ollama
# 5. Save to PostgreSQL (reports table)
# 6. Optionally generate PDF

# API Endpoint:
POST /api/report/generate
Body: {
  "change_id": 1,
  "region_name": "Western Ghats",
  "vegetation_change": -12.5,
  "water_change": 3.2,
  "urban_change": 2.1,
  "severity": "HIGH",
  "weather_context": {
    "avg_temperature": 28.5,
    "total_precipitation": 45.2,
    "drought_index": 0.72,
    "weather_impact": "Drought conditions likely contributed to vegetation loss"
  }
}
Response: {
  "title": "Western Ghats Vegetation Analysis Q1 2024",
  "summary": "Significant deforestation detected, exacerbated by drought conditions...",
  "content": "## Vegetation Analysis\n\n### Findings\n...\n\n### Weather Impact\nDrought conditions (precipitation 45% below average) likely contributed to vegetation stress...",
  "risk_level": "HIGH",
  "recommendations": [
    "Deploy ground survey team",
    "Cross-reference with logging permits",
    "Monitor rainfall patterns for recovery assessment"
  ]
}
```

### Step 6.5: Ollama Integration Example
```python
import requests

def query_ollama(prompt: str, context: str) -> str:
    response = requests.post(
        "http://localhost:11434/api/generate",
        json={
            "model": "qwen3:1.5b",
            "prompt": f"""You are an environmental analyst. Based on the following data, generate a detailed analysis.

Context:
{context}

Question: {prompt}

Include weather impact assessment in your analysis. Consider how temperature, precipitation, and wind patterns may have influenced the observed changes.

Provide a structured analysis with sections: Findings, Weather Impact, Risk Assessment, Recommendations.""",
            "stream": False
        }
    )
    return response.json()["response"]
```

### Deliverables
- [ ] Qdrant Cloud connected
- [ ] Ollama running with Qwen3 1.5B
- [ ] Document embedding working
- [ ] Hybrid retrieval (BM25 + vector) working
- [ ] Report generation producing structured output
- [ ] Reports stored in `reports` table

---

## Phase 7: AI Agent System

### Goal
Build a 3-agent pipeline (Planner → Retriever → Reporter) that autonomously processes satellite data.

### Prerequisites
- Phase 6 complete (RAG + reports working)

### Step 7.1: Implement Planner Agent
File: `services/rag-service/app/agents/planner.py`

```python
# The Planner Agent:
# 1. Receives a monitoring request (region + time range)
# 2. Queries database for available images
# 3. Determines optimal image pairs for comparison
# 4. Creates a processing plan:
#    - Which images to fetch
#    - Which indices to compute
#    - Which changes to detect
# 5. Returns a structured plan

class PlannerAgent:
    async def create_plan(self, region_id: int, time_range: dict) -> dict:
        # Query available images
        images = await query(
            "SELECT * FROM satellite_images WHERE region_id = $1 AND date BETWEEN $2 AND $3",
            [region_id, time_range["start"], time_range["end"]]
        )
        
        # Determine image pairs (before/after)
        pairs = self._find_optimal_pairs(images)
        
        # Create plan
        return {
            "region_id": region_id,
            "image_pairs": pairs,
            "indices_to_compute": ["NDVI", "NDWI", "NDBI"],
            "severity_threshold": "MEDIUM"
        }
```

### Step 7.2: Implement Retriever Agent
File: `services/rag-service/app/agents/retriever.py`

```python
# The Retriever Agent:
# 1. Receives a plan from the Planner
# 2. Executes satellite data fetching
# 3. Triggers image processing
# 4. Runs change detection
# 5. Embeds results into Qdrant
# 6. Returns processed results

class RetrieverAgent:
    async def execute_plan(self, plan: dict) -> dict:
        results = []
        for pair in plan["image_pairs"]:
            # Fetch satellite data
            await call_satellite_service(pair)
            
            # Compute indices
            await call_processing_service(pair)
            
            # Detect changes
            change = await call_change_service(pair)
            
            # Embed into Qdrant
            await call_rag_embed(change)
            
            results.append(change)
        
        return {"changes": results, "plan": plan}
```

### Step 7.3: Implement Reporter Agent
File: `services/rag-service/app/agents/reporter.py`

```python
# The Reporter Agent:
# 1. Receives processed results from Retriever
# 2. Queries RAG for context
# 3. Generates comprehensive report
# 4. Creates alerts for critical findings
# 5. Returns final report

class ReporterAgent:
    async def generate_report(self, results: dict) -> dict:
        # Query RAG for context
        context = await query_rag(results)
        
        # Generate report using Ollama
        report = await generate_with_llm(context)
        
        # Create alerts if needed
        for change in results["changes"]:
            if change["severity"] in ["HIGH", "CRITICAL"]:
                await create_alert(change)
        
        return report
```

### Step 7.4: Agent Pipeline Endpoint
File: `services/rag-service/app/routes/agent_pipeline.py`

```python
POST /api/agent/run
Body: {
  "region_id": 1,
  "time_range": {
    "start": "2024-01-01",
    "end": "2024-06-30"
  }
}
Response: {
  "plan": {...},
  "results": {...},
  "report": {...},
  "alerts_created": 2,
  "status": "completed"
}
```

### Deliverables
- [ ] Planner agent creating processing plans
- [ ] Retriever agent executing plans
- [ ] Reporter agent generating reports
- [ ] Full pipeline working end-to-end
- [ ] Alerts auto-created for critical findings

---

## Phase 8: Deployment (Oracle Cloud + Vercel)

### Goal
Deploy the entire system to production on Oracle Cloud Always-Free tier.

### Prerequisites
- Oracle Cloud account (free tier)
- Vercel account (free tier)
- Domain name (optional, can use IP)

### Step 8.1: Oracle Cloud Setup
1. Sign up at https://cloud.oracle.com/
2. Create Always-Free VM (Ubuntu 22.04, 4 cores, 24GB RAM)
3. Open ports: 80, 443, 3001, 8001-8005, 5432, 6333
4. SSH into VM:
```bash
ssh -i ~/.ssh/id_rsa ubuntu@your_vm_ip
```

### Step 8.2: Install Docker on VM
```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

### Step 8.3: Copy Project to VM
```bash
# From local machine:
scp -r /path/to/geowatch ubuntu@your_vm_ip:/home/ubuntu/geowatch

# Or use git:
cd /home/ubuntu
git clone https://github.com/yourusername/geowatch.git
```

### Step 8.4: Configure Environment Variables
File: `docker-compose.prod.yml` (new file)
```yaml
# Production overrides:
# - Remove local volumes (use managed PostgreSQL)
# - Add SSL termination (nginx)
# - Set proper environment variables
# - Add health checks
```

File: `.env.production`
```
# Database (use Oracle Cloud managed PostgreSQL or Docker)
DATABASE_URL=postgresql://geowatch:password@localhost:5432/geowatch

# JWT
JWT_SECRET=your-production-secret-key-min-32-chars
JWT_EXPIRY=7d

# External APIs
COPERNICUS_USER=your_username
COPERNICUS_PASS=your_password
GOOGLE_DRIVE_FOLDER_ID=your_folder_id
GOOGLE_DRIVE_CREDENTIALS=credentials/google_drive.json
QDRANT_URL=https://your-cluster.qdrant.io:6333
QDRANT_API_KEY=your_api_key

# Frontend
NEXT_PUBLIC_API_URL=https://your-domain.com
```

### Step 8.5: Set Up Nginx Reverse Proxy
File: `/etc/nginx/sites-available/geowatch`
```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend (Vercel handles this, but for development)
    location / {
        proxy_pass http://localhost:3000;
    }

    # API Gateway
    location /api/ {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Microservices (internal only)
    location ~ ^/(satellite|process|change|rag|report)/ {
        proxy_pass http://localhost:3001;
    }
}
```

### Step 8.6: Deploy Frontend to Vercel
```bash
# From local machine:
cd apps/frontend
vercel --prod

# Or connect GitHub repo to Vercel dashboard
# Set environment variable: NEXT_PUBLIC_API_URL=https://your-domain.com
```

### Step 8.7: Deploy Backend to Oracle Cloud
```bash
# SSH into VM
cd /home/ubuntu/geowatch

# Build and start all services
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build

# Verify all services
docker-compose ps
curl http://localhost:3001/health
```

### Step 8.8: SSL Certificate (Let's Encrypt)
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### Deliverables
- [ ] Oracle Cloud VM configured
- [ ] Docker installed and running
- [ ] All services deployed
- [ ] Nginx reverse proxy configured
- [ ] SSL certificate installed
- [ ] Frontend deployed to Vercel
- [ ] API accessible at https://your-domain.com
- [ ] All endpoints tested

---

## Quick Reference: Ports & Services

| Service | Port | Health Check |
|---------|------|--------------|
| Frontend (Next.js) | 3000 | `curl http://localhost:3000` |
| Express Gateway | 3001 | `curl http://localhost:3001/health` |
| Satellite Service | 8001 | `curl http://localhost:8001/health` |
| Processing Service | 8002 | `curl http://localhost:8002/health` |
| Change Service | 8003 | `curl http://localhost:8003/health` |
| RAG Service | 8004 | `curl http://localhost:8004/health` |
| Report Service | 8005 | `curl http://localhost:8005/health` |
| PostgreSQL | 5432 | `docker exec geowatch-postgres pg_isready` |
| Qdrant | 6333 | `curl http://localhost:6333/healthz` |

## Quick Reference: Database Tables

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| users | User accounts | id, email, password_hash, role |
| regions | Monitored areas | id, user_id, name, coordinates (PostGIS) |
| satellite_images | Fetch imagery metadata | id, region_id, image_id, date, cloud_cover |
| spectral_indices | NDVI/NDWI/NDBI results | id, satellite_image_id, index_name, min/max/mean/std, tile_url |
| changes | Detected changes | id, region_id, severity, vegetation/water/urban_change |
| reports | Generated reports | id, region_id, change_id, title, content, risk_level |
| alerts | Active alerts | id, region_id, type, severity, message, read |
| weather_records | Weather data | id, region_id, date, temp_max, temp_min, precipitation, wind_speed |

## Quick Reference: API Endpoints

### Auth
```
POST /api/auth/login        → { user, token }
POST /api/auth/register     → { user, token }
GET  /api/auth/me           → user
PUT  /api/auth/me           → user
POST /api/auth/change-password → { message }
```

### Regions
```
GET    /api/regions         → [regions]
GET    /api/regions/:id     → region
POST   /api/regions         → region (with lat/lng/geometry)
PUT    /api/regions/:id     → region
DELETE /api/regions/:id     → { message }
```

### Changes
```
GET /api/changes            → [changes]
GET /api/changes/:id        → change
```

### Alerts
```
GET    /api/alerts          → [alerts]
PUT    /api/alerts/:id/read → { message }
PUT    /api/alerts/read-all → { message }
DELETE /api/alerts/:id      → { message }
```

### Reports
```
GET  /api/reports           → [reports]
GET  /api/reports/:id       → report
POST /api/reports/generate  → report
```

### Stats
```
GET /api/stats              → { totalRegions, totalChanges, activeAlerts, ... }
```

### Weather (Phase 5)
```
GET  /api/weather/:region_id → [weather_records]
POST /api/weather/fetch      → { fetched, stored }
```

### Processing (Phase 4 + 5++)
```
POST /process/indices                          → compute NDVI/NDWI/NDBI (cache fast path)
POST /process/tiles                            → generate tiles (cache fast path)
GET  /process/state/{image_id}                 → fast workflow-state lookup (3 SQL queries)
GET  /process/full_png/{image_id}/{index_name} → stream full-res colormap PNG from cache
POST /process/analyze                          → analyze image metadata + bounds
GET  /process/health                           → { status: "healthy" }
```

### Satellite (Phase 5++)
```
POST /satellite/fetch                          → search + UPSERT (preserves workflow state)
POST /satellite/download/{image_id}            → download ZIP + upload to Google Drive
POST /satellite/cleanup/{image_id}             → delete Drive ZIP + write cleanup_status audit
POST /satellite/drive/reauth/start             → begin OAuth flow (returns auth url)
POST /satellite/drive/reauth/complete          → finalize Drive OAuth with consent code
GET  /satellite/metadata/{image_id}            → read satellite_images row + JSONB metadata
GET  /satellite/list/{region_id}               → list all images for a region
```

### Frontend Pages
```
/login                       → JWT auth with demo credentials
/dashboard                   → Stats + Spectral Indices panel + Alerts
/map                         → Satellite list + Processing + Layer toggles
/alerts                      → CRUD alerts with severity filtering
/reports                     → List + search reports
/settings                    → Profile, password, regions management
```

## Current Credentials

| Service | Email | Password |
|---------|-------|----------|
| Admin | admin@geowatch.ai | admin123 |
| Test User | test@geowatch.ai | test1234 |

## Next Steps

### Phase 5: Change Detection + Weather
1. Implement temporal image comparison (before/after)
2. Build severity scoring algorithm (0-100)
3. Generate GeoJSON change polygons
4. Auto-create alerts for HIGH/CRITICAL changes
5. Frontend: before/after map comparison
6. Integrate Open-Meteo API for historical weather data
7. Store weather records in `weather_records` table
8. Add weather-aware severity adjustment
9. Update WeatherWidget with real API data
10. Add weather proxy routes to Express gateway

### Phase 6: RAG + Reports
1. Set up Qdrant Cloud free tier
2. Install Ollama with Qwen3 1.5B
3. Document embedding with BGE-M3
4. Hybrid retrieval (BM25 + vector)
5. Structured report generation

### Phase 7: AI Agents
1. Planner agent (create processing plans)
2. Retriever agent (execute plans)
3. Reporter agent (generate reports)

### Phase 8: Deployment
1. Oracle Cloud VM setup
2. Docker production config
3. Nginx + SSL
4. Vercel frontend deployment