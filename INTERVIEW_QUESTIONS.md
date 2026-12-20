# GeoWatch AI - Interview Question Bank

> AI-powered geospatial monitoring & RAG platform. Sentinel-2 ingestion, GPU-accelerated spectral indices, weather-aware change detection, and a (stubbed) RAG report layer. This bank contains 50 medium + 50 advanced + 55 CS-fundamentals questions, each tied to actual code/docs in the repo. File:line references are included.

---

## Table of Contents

1. [Section 1 - Medium Questions (Q1-Q50)](#section-1--medium-questions-q1q50)
   - 1.1 System Overview & Architecture
   - 1.2 Tech Stack
   - 1.3 Core Domain (Geospatial / Spectral)
   - 1.4 Data Model
   - 1.5 API Surface
   - 1.6 Frontend Fundamentals
   - 1.7 Dev Workflow & Testing
2. [Section 2 - Advanced Questions (Q51-Q100)](#section-2--advanced-questions-q51q100)
   - 2.1 Storage Strategy
   - 2.2 Caching & Performance
   - 2.3 GPU Pipeline
   - 2.4 Change Detection & Severity
   - 2.5 Microservices & Reliability
   - 2.6 Auth & Security
   - 2.7 Production & Deployment Tradeoffs
3. [Section 3 - CS Fundamentals (Q101-Q155)](#section-3--cs-fundamentals-q101q155)

---

## Section 1 - Medium Questions (Q1-Q50)

### 1.1 System Overview & Architecture

**Q1. How many services does GeoWatch run, and what are their respective ports?**

**Answer:** Seven services in total: Next.js frontend (3000), Express gateway (3001), satellite (8001), processing (8002), change (8003), RAG (8004), report (8005), plus Qdrant (6333). Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml:1-155`, `README.md:36-43`

**Q2. What architecture pattern does the backend follow and what is the role of the Express gateway?**

**Answer:** A distributed microservices architecture. The Express gateway (`services/express-gateway/src/server.js:21-69`) is the single entry point that handles CORS, JWT, rate-limiting, then proxies `/satellite`, `/process`, `/rag`, `/weather`, `/change` to FastAPI services, and exposes REST endpoints under `/api/*` backed by Neon PostgreSQL. Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q3. Where does the user state live versus the satellite-image data?**

**Answer:** User state (auth, regions, alerts, changes, reports, weather) lives in Neon Serverless PostgreSQL. Image bands and tiles live on Google Drive (15 GB free tier, the *only* persistent blob store); in-flight ZIPs and tile scratch are RAM-only tmpfs. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `ARCHITECTURE.md` §3.4, `STATUS.md` "Phase 5++ Hardening"

**Q4. What is the role of tmpfs in the docker-compose configuration?**

**Answer:** `tmpfs` mounts (`docker-compose.yml:66,91,116`) put `/tmp` in RAM for satellite (2 GB), processing (4 GB), and change (2 GB) services; nothing persists across container restarts. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q5. Which service consumes GPU and how is that declared in compose?**

**Answer:** Only the processing service uses GPU via `deploy.resources.reservations.devices.driver=nvidia` (`docker-compose.yml:92-98`). Base image is `nvidia/cuda:12.4.1-devel-ubuntu22.04`. VRAM cap is 4 GB on RTX 2050. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q6. What is the satellite -> processing -> change top-level pipeline?**

**Answer:** 1) Satellite service queries Copernicus CDSE and stores metadata in Neon; 2) user downloads ZIP, pushed to Drive; 3) processing extracts bands, computes NDVI/NDWI/NDBI on GPU, caches zstd-compressed arrays in `computed_indices`; 4) change service loads cached arrays, runs scikit-image/shapely diffing, scores severity, attaches Open-Meteo context, emits alerts. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `ARCHITECTURE.md` §4.1, `STATUS.md` 'Change Detection Pipeline'

**Q7. Why are there five FastAPI services instead of one big app?**

**Answer:** Single-responsibility scaling - the GPU-heavy processing service needs NVIDIA reservation, change service has its own CPU-heavy raster pipeline, satellite service holds long-lived OAuth tokens. Splitting also lets you redeploy RAG/report stubs without touching the GPU box. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`, `ARCHITECTURE.md` §3

**Q8. Where is Qdrant used in the current build?**

**Answer:** Qdrant is imported by the rag-service Docker image (`docker-compose.yml:3-15`) and listed in `requirements.txt:5` (`qdrant-client>=1.12.0`), but the current `/embed` and `/query` routes return hardcoded canned responses - no real embedding yet. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/rag-service`

### 1.2 Tech Stack

**Q9. List the major frameworks used.**

**Answer:** Next.js 16 + React 19 + Material UI v6 + react-leaflet + Recharts frontend; Express 4 + helmet + express-rate-limit on the gateway; FastAPI 0.115 + rasterio + GDAL + CuPy + scikit-image + shapely on data services; psycopg2-binary for DB; Neon + PostGIS; Qdrant vector DB. Frontend bit: `apps/frontend/package.json` Next.js 16 + React 19 + Material UI v6 (despite ad copy saying Tailwind). Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/package.json`, `services/*/requirements.txt`

**Q10. Why FastAPI instead of Flask for the data services?**

**Answer:** Pydantic validation + async routes + automatic OpenAPI generation make FastAPI a natural fit for the proxy/GPU pipeline; it also handles streaming responses (`/process/full_png/...` returns a `StreamingResponse` PNG). To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/process */requirements.txt`

**Q11. Why store blobs on Google Drive instead of the database?**

**Answer:** Postgres BYTEA via Neon free tier is 0.5 GB total cap - too small for multi-scene ZIPs (~500 MB each). Google Drive gives 15 GB free and supports OAuth. Single persistent blob store keeps containers stateless. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md` 'Phase 5++ Storage model'

**Q12. What database client is used and what firewall workaround helps here?**

**Answer:** `psycopg2-binary` with SSL, forced IPv4 via `NODE_OPTIONS=--dns-result-order=ipv4first` (`docker-compose.yml:27`) and `family: 4` flag in Node pg client. IPv6 must be avoided because Docker on Windows uses an IPv4 userland proxy. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`, `ARCHITECTURE.md`

**Q13. Which Python library produces the colored spectral-index PNGs?**

**Answer:** Matplotlib `LinearSegmentedColormap` produces the colormaps, `gpu_colormap` returns RGB uint8 (`services/processing-service/app/core/gpu.py:169-200`), saved through PIL `Image.fromarray` in `compute.py:83-91`. Compute bit: `compute.py` lines 23-90 host the three index formulas and the `LinearSegmentedColormap` RGB lookups. `index_to_image` emits a single PNG; `generate_tiles` emits ~1849 256x256 tiles for a full 10980x10980 scene. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/compute.py`

**Q14. Which libraries handle geospatial vector geometry?**

**Answer:** `shapely` for polygons (in change-service detector) and `psycopg2` for PostGIS WKT conversion (`geometry GEOMETRY(MULTIPOLYGON, 4326)` from `001_initial_schema.sql:57`). Algo bit: `detector.py` 484 lines - threshold 0.2, scikit-image `label()` connected-components, shapely MultiPolygon, then WKT conversion writes `changes.geometry`. Severity + Open-Meteo context creates alerts for HIGH/CRITICAL. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/core/detector.py`

**Q15. What's the test stack currently?**

**Answer:** None committed. There is no pytest, vitest, or jest config in the repo. STATUS.md has manual curl commands for verifying the cache fast path and the UPSERT preservation invariants. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md` 'Verification Plan'

### 1.3 Core Domain (Geospatial / Spectral)

**Q16. What does NDVI stand for, formula, and which Sentinel-2 bands?**

**Answer:** Normalized Difference Vegetation Index. Formula `(B08 - B04) / (B08 + B04 + 1e-10)`. Uses NIR (B08) and Red (B04). Implemented at `services/processing-service/app/core/compute.py:23-24`. Compute bit: `compute.py` lines 23-90 host the three index formulas and the `LinearSegmentedColormap` RGB lookups. `index_to_image` emits a single PNG; `generate_tiles` emits ~1849 256x256 tiles for a full 10980x10980 scene. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/compute.py`

**Q17. What is NDWI and which bands?**

**Answer:** Water-body detection: `(B03 - B08) / (B03 + B08 + 1e-10)`. Bands are Green (B03) and NIR (B08). `compute.py:27-28`. Compute bit: `compute.py` lines 23-90 host the three index formulas and the `LinearSegmentedColormap` RGB lookups. `index_to_image` emits a single PNG; `generate_tiles` emits ~1849 256x256 tiles for a full 10980x10980 scene. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/compute.py`

**Q18. What is NDBI and which bands?**

**Answer:** Built-up / urban index: `(B11 - B08) / (B11 + B08 + 1e-10)`. Uses SWIR (B11) and NIR (B08). `compute.py:31-32`. Compute bit: `compute.py` lines 23-90 host the three index formulas and the `LinearSegmentedColormap` RGB lookups. `index_to_image` emits a single PNG; `generate_tiles` emits ~1849 256x256 tiles for a full 10980x10980 scene. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/compute.py`

**Q19. Why is +1e-10 added in the denominator?**

**Answer:** To avoid divide-by-zero where both bands are near zero (dark shadows, missing data). `gpu.py:102,104,106`. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q20. What is Sentinel-2 scene resolution and how does it affect processing?**

**Answer:** Most bands are 10 m (B02/B03/B04/B08). B11 is 20 m. A full tile is ~10980x10980 (~460 MB float32). `TILE_SIZE=256` (`config.py:16`) yields ~1849 tiles per scene. Config bit: `services/processing-service/app/core/config.py` lines 27-65 - the runtime dials (`ENABLE_CACHE_FAST_PATHS`, `PURGE_LOCAL_ZIP_AFTER_CACHE`, `DELETE_COPERNICUS_ZIP_AFTER_PROCESS`, `KEEP_COPERNICUS_ZIP`, `LOCAL_STORAGE_PATH`, `TILE_OUTPUT_PATH`) flip the cache behaviour without code changes. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/config.py`

**Q21. What is the role of cloud cover?**

**Answer:** Cloud cover thresholds filter Copernicus CDSE search results - low-cloud scenes preferred. Stored as `cloud_cover DECIMAL(5,2)` in `satellite_images` (`001_initial_schema.sql:38`). Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

**Q22. What does Copernicus CDSE return for a search?**

**Answer:** Sentinel-2 product metadata (uuid, date, cloud cover, download URL, bands). Fetched via `services/satellite-service/app/core/copernicus.py` and persisted in Neon via UPSERT. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/copernicus.py`

**Q23. What authentication does Copernicus CDSE need?**

**Answer:** OAuth2 client credentials (`COPERNICUS_CLIENT_ID`, `COPERNICUS_CLIENT_SECRET`) plus username/password (`COPERNICUS_USERNAME`, `COPERNICUS_PASSWORD`). Wired in `docker-compose.yml:53-55`. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

### 1.4 Data Model

**Q24. How many tables exist and the canonical migration set?**

**Answer:** 10 tables across 5 SQL migrations in `database/migrations/`: users, regions, satellite_images, spectral_indices, computed_indices (004), image_bounds (004), changes, reports, alerts, weather_records. Migration 005 fixes a unique constraint on spectral_indices (docs list only 4). To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/`

**Q25. What PostGIS columns are present and indexed?**

**Answer:** `regions.coordinates GEOMETRY(POLYGON, 4326)` (GiST), `changes.geometry GEOMETRY(MULTIPOLYGON, 4326)`. Spatial index `idx_regions_coordinates USING GIST(coordinates)` at `001_initial_schema.sql:30`. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

**Q26. What is the JSONB column on satellite_images.metadata used for?**

**Answer:** Workflow audit: `storage`, `drive_id`, `cleanup_status`, `cleanup_at`, `freed_bytes`, `size_bytes`, plus per-band info. Merged with `|| jsonb_build_object(...)` and key-removal via `(metadata - 'drive_id')` (`services/satellite-service/app/core/database.py:204-205`). DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/database.py`

**Q27. What gets stored in computed_indices?**

**Answer:** zstd-compressed float32 arrays: `ndvi_array`, `ndwi_array`, `ndbi_array` BYTEA columns keyed by `image_id`. ~10:1 compression (460 MB -> ~45 MB on a 10980^2 scene). See `STATUS.md` 'Computed Indices Caching'. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md`

**Q28. What are image_bounds for?**

**Answer:** Geographic bounding box per scene (lat/lng corners). Enables the timeline slider and aligned multi-layer Leaflet overlays (`STATUS.md` §4.1). Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md`

**Q29. How is a regions row tied to its owning user?**

**Answer:** `regions.user_id INTEGER REFERENCES users(id) ON DELETE CASCADE` (`001_initial_schema.sql:21`). Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

**Q30. What is the default admin account?**

**Answer:** `admin@geowatch.ai / admin123` (test user `test@geowatch.ai / test1234`). The bcrypt hash for admin is seeded at `001_initial_schema.sql:115`. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

### 1.5 API Surface

**Q31. List the seven Express-gateway /api/* route modules.**

**Answer:** `auth.js`, `regions.js`, `changes.js`, `reports.js`, `alerts.js`, `stats.js`, `satellite.js` (mounted in `services/express-gateway/src/server.js:53-59`). Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q32. List the five /service proxies mounted before body-parsing.**

**Answer:** `/satellite`, `/process`, `/rag`, `/weather`, `/change` (`server.js:30-34`). Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q33. What rate limit does the gateway use?**

**Answer:** 100 requests per 1-minute window, applied only to `/api/*` (`server.js:40-45` - `app.use("/api/", limiter)`). Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q34. What security headers are present?**

**Answer:** `helmet` with `crossOriginResourcePolicy.cross-origin` (`server.js:25`). CORS locked to `CORS_ORIGIN` (default `http://localhost:3000`). Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q35. What is the JWT shape and how is it verified?**

**Answer:** Bearer in `Authorization` header. `jwt.verify(token, process.env.JWT_SECRET)` (`services/express-gateway/src/middleware/auth.js:11`). 24h expiry (`JWT_EXPIRY` env). Failed verification returns 401; insufficient role returns 403. Auth bit: `services/express-gateway/src/middleware/auth.js` is 28 lines - `jwt.verify`, `Bearer` parse, and `authorize(...roles)` form the entire RBAC layer. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/middleware/auth.js`

**Q36. Which processing-service endpoints expose cache hits versus full compute?**

**Answer:** `POST /process/indices` (slow ~60s GPU; fast ~1-2s from `computed_indices`), `POST /process/tiles`, `POST /process/analyze`, `GET /process/state/{image_id}`, `GET /process/full_png/{image_id}/{index_name}` (`STATUS.md` 'Cache fast paths'). Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md`

**Q37. What does GET /process/state/{image_id} return?**

**Answer:** A 3-query response (~50 ms): `exists_in_db, downloaded, computed, computed_count, last_computed_at, tile_storage, cleanup_status, size_bytes, freed_bytes, last_cleanup_at`. Powers frontend per-row button swap. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q38. What is the change-detection endpoint contract?**

**Answer:** `POST /change/detect` takes two `image_id`s, diffs cached NDVI/NDWI/NDBI arrays, applies threshold 0.2, returns MultiPolygon geometry, severity, weather_context. See `services/change-service/app/core/detector.py`. Algo bit: `detector.py` 484 lines - threshold 0.2, scikit-image `label()` connected-components, shapely MultiPolygon, then WKT conversion writes `changes.geometry`. Severity + Open-Meteo context creates alerts for HIGH/CRITICAL. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/core/detector.py`

### 1.6 Frontend Fundamentals

**Q39. Which pages does the frontend ship?**

**Answer:** `/dashboard`, `/map`, `/alerts`, `/reports`, `/settings`, `/login`, `/register`. (Confirmed under `apps/frontend/src/app/`.) To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/src/app/`

**Q40. State management library?**

**Answer:** React local state (`useState`, `useEffect`, `useMemo`). No Redux/Zustand/Recoil. `apps/frontend/src/app/dashboard/page.tsx` uses `useMemo` for date-bucketed change counts. UI bit: `apps/frontend/src/app/map/page.tsx` 2374 lines - the per-row `imageStates` map, `handleViewAnalysis`, and `LAYER_TO_INDEX` opacity/z values drive stack of NDWI/NDVI/NDBI ImageOverlays in `MapView.tsx`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/src/app/dashboard/page.tsx`

**Q41. Where do Leaflet overlays get their image URLs?**

**Answer:** From `GET /process/full_png/{image_id}/{index_name}`. Multi-layer NDWI/NDVI/NDBI rendered in `MapView.tsx` via `<OverlayLayers>`, opacity 0.55, z 50/60/70. UI bit: `apps/frontend/src/app/map/page.tsx` 2374 lines - the per-row `imageStates` map, `handleViewAnalysis`, and `LAYER_TO_INDEX` opacity/z values drive stack of NDWI/NDVI/NDBI ImageOverlays in `MapView.tsx`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/src/components/MapView.tsx`

**Q42. What is the eye-icon metadata drawer?**

**Answer:** Per-row expandable drawer on the satellite image list. Shows storage icon (`HardDrive`/`CloudOff`), size, computed_count, last_computed_at, optional Drive ID link - drawn from `imageStates: Record<string, ImageProcessState>` populated once on region select (`STATUS.md` 'Frontend row state machine'). UI bit: `apps/frontend/src/app/map/page.tsx` 2374 lines - the per-row `imageStates` map, `handleViewAnalysis`, and `LAYER_TO_INDEX` opacity/z values drive stack of NDWI/NDVI/NDBI ImageOverlays in `MapView.tsx`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/src/app/map/page.tsx`

**Q43. Why does MUI co-exist with Tailwind in the package?**

**Answer:** Documentation (STATUS.md, ARCHITECTURE.md) advertises Tailwind, but `apps/frontend/package.json` actually ships Material UI v6 + Emotion; Tailwind is in `devDependencies`. Doc-to-code drift. Frontend bit: `apps/frontend/package.json` Next.js 16 + React 19 + Material UI v6 (despite ad copy saying Tailwind). Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/package.json`

**Q44. How does the timeline slider filter results?**

**Answer:** Click-drag handles on `TimelineSlider.tsx` filter `filteredSatelliteImages` by `image_bounds`/image-date range. Resolved in Phase 5 from the original broken issue (per STATUS known-issues). UI bit: `apps/frontend/src/app/map/page.tsx` 2374 lines - the per-row `imageStates` map, `handleViewAnalysis`, and `LAYER_TO_INDEX` opacity/z values drive stack of NDWI/NDVI/NDBI ImageOverlays in `MapView.tsx`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/src/components/TimelineSlider.tsx`

### 1.7 Dev Workflow & Testing

**Q45. What is npm run dev:cold?**

**Answer:** `node scripts/dev-cold.js` - a helper that pre-warms containers and clears Next.js caches. Frontend bit: `apps/frontend/package.json` Next.js 16 + React 19 + Material UI v6 (despite ad copy saying Tailwind). Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/package.json`

**Q46. What command brings up the backend?**

**Answer:** `docker-compose up -d` from the project root (`README.md:18-19`). Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `README.md`

**Q47. What credentials do you need before running?**

**Answer:** `COPERNICUS_*` (CDSE API), `GOOGLE_DRIVE_FOLDER_ID`, `GOOGLE_*` OAuth tokens (run `python google_drive_login.py` once), `DATABASE_URL` (Neon), `JWT_SECRET`. See `.env.example`. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `.env.example`

**Q48. Where does Ollama fit in?**

**Answer:** Local LLM server for Phase 6/7 - `ollama pull qwen3:1.5b` per `README.md:30-32`. URL `OLLAMA_BASE_URL=http://host.docker.internal:11434` (`docker-compose.yml:133`). Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q49. How is seed data loaded?**

**Answer:** `database/seed.sql` plus migration 005 for default admin/test users. Two default users + demo regions for Western Ghats, Sundarbans, Thar, etc. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/seed.sql`

**Q50. What monitoring & alerting is configured at platform level?**

**Answer:** Each FastAPI service exposes `/health`. There is no Prometheus/Grafana/alertmanager wired (mentioned only as target in `ARCHITECTURE.md` §9). Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `ARCHITECTURE.md`


---

## Section 2 - Advanced Questions (Q51-Q100)

### 2.1 Storage Strategy

**Q51. Why is Google Drive the *only* persistent blob store instead of S3/R2?**

**Answer:** Free-tier cost. 15 GB suffices for sentinel ZIPs (deleted post-process) + tile PNGs. R2 placeholder env vars remain in `report-service` (`docker-compose.yml:148-150`) for future migration. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q52. Why tmpfs instead of Docker named volumes?**

**Answer:** Local named volumes survive restarts and grow without bound. tmpfs keeps disk usage off host SSD and matches the RAM-only scratch model - ZIPs are deleted on cleanup; cache arrays live in DB; tiles auto-regen from cached arrays on container restart. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md` 'Phase 5++'

**Q53. What audit trail does Drive deletion leave behind?**

**Answer:** JSONB on `satellite_images.metadata`: `cleanup_status='deleted'` + `cleanup_at` (ISO) + `freed_bytes`. The `drive_id` is wiped from metadata so a future re-download re-uploads cleanly (`services/satellite-service/app/core/database.py:200-205`). DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/database.py`

**Q54. Why delete the Copernicus ZIP after compute instead of keeping it?**

**Answer:** NDVI/NDWI/NDBI float32 arrays are persisted zstd-compressed (~45 MB) in `computed_indices`. The original ZIP (~500 MB) is no longer needed unless you intend to compute new indices (EVI, SAVI) - escape hatch `KEEP_COPERNICUS_ZIP=true` (`config.py:58-65`). Config bit: `services/processing-service/app/core/config.py` lines 27-65 - the runtime dials (`ENABLE_CACHE_FAST_PATHS`, `PURGE_LOCAL_ZIP_AFTER_CACHE`, `DELETE_COPERNICUS_ZIP_AFTER_PROCESS`, `KEEP_COPERNICUS_ZIP`, `LOCAL_STORAGE_PATH`, `TILE_OUTPUT_PATH`) flip the cache behaviour without code changes. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/config.py`

**Q55. What is PRESERVED_METADATA_KEYS and why does it exist?**

**Answer:** `services/satellite-service/app/core/database.py:105` defines it as `("storage", "drive_id", "cleanup_status", "cleanup_at", "freed_bytes")`. Keeps the workflow state machine intact on re-fetch UPSERT - otherwise download_url/storage/dirve_id get overwritten and the Process button disappears. DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/database.py`

**Q56. Why does the database keep Drive-deleted blobs in metadata?**

**Answer:** Frontend row chip machine keys off `cleanup_status='deleted'` differently from `cleanup_status is None`. Without preservation, the row downgrades back to Not Downloaded. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md` 'Frontend row state machine'

**Q57. What is the storage micro-cost equation for one scene?**

**Answer:** ~500 MB raw ZIP on Drive (one-time, deleted) + ~45 MB zstd-compressed arrays in Neon (forever) + ~20 MB tile PNGs (RAM, regenerated from cache). Steady state is dominated by Neon - Drive near-empty in steady state. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md` 'Hardening'

### 2.2 Caching & Performance

**Q58. What is the fast path on POST /process/indices?**

**Answer:** `has_computed_index_for(image_id, 'NDVI') AND ... AND 'NDBI'` (`processing.py:338`) is a 3-row check. If all three exist, the controller reads pre-computed stats from `spectral_indices` and skips ZIP extraction, GPU compute, and tile regen - ~1-2s response vs ~60s cold. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q59. What is the master switch for cache fast paths?**

**Answer:** `ENABLE_CACHE_FAST_PATHS` env var (`config.py:38-44`). Set to `"false"` to force the slow path for benchmarking (default `true`). Config bit: `services/processing-service/app/core/config.py` lines 27-65 - the runtime dials (`ENABLE_CACHE_FAST_PATHS`, `PURGE_LOCAL_ZIP_AFTER_CACHE`, `DELETE_COPERNICUS_ZIP_AFTER_PROCESS`, `KEEP_COPERNICUS_ZIP`, `LOCAL_STORAGE_PATH`, `TILE_OUTPUT_PATH`) flip the cache behaviour without code changes. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/config.py`

**Q60. How does the cache decision tree decide between Drive re-download and DB cache?**

**Answer:** `load_computed_index(image_id, index_name)` (`processing.py:260`) reads compressed BYTEA and decompresses zstd on the fly. Only if it raises (cache miss) does it fall back to extracting `.jp2` bands from the ZIP. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q61. Why zstd instead of gzip for compressing float32 arrays?**

**Answer:** zstd is faster at decompression (~500 MB/s) and produces similar ratios for non-text data. The ~10:1 ratio quoted is essentially identical to gzip on this float32 payload, but zstd's streaming API plays nicely with FastAPI `StreamingResponse`. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md`

**Q62. What is PURGE_LOCAL_ZIP_AFTER_CACHE and when does it fire?**

**Answer:** Default `true` (`config.py:27-35`). After a successful 3-index write, `purge_local_zip_if_drives_backed(image)` (`processing.py:426`) checks for a remote backup (Drive file_id OR `file://`) before deleting the local ZIP. Config bit: `services/processing-service/app/core/config.py` lines 27-65 - the runtime dials (`ENABLE_CACHE_FAST_PATHS`, `PURGE_LOCAL_ZIP_AFTER_CACHE`, `DELETE_COPERNICUS_ZIP_AFTER_PROCESS`, `KEEP_COPERNICUS_ZIP`, `LOCAL_STORAGE_PATH`, `TILE_OUTPUT_PATH`) flip the cache behaviour without code changes. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/config.py`

**Q63. What is the role of get_image_bounds_record?**

**Answer:** Returns the saved bounds in a single bulk-read (`processing.py:411`), avoiding re-deriving it from `image_id`. Used by Leaflet overlay layer and the timeline filter. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q64. What is the cache invalidation rule?**

**Answer:** A successful `/process/indices` recompute always overwrites - but the slow path is only triggered when `has_computed_index_for` returns False for all three indices. Partial invalidation is not supported (no per-index TTL); only "rebuild from scratch". Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q65. How is cache stampede avoided in the current build?**

**Answer:** There is no explicit lock - concurrent `/process/indices` for the same image can both fire GPU work. Mitigation: `ENABLE_CACHE_FAST_PATHS=true` ensures repeat hit avoids GPU entirely. No Redis, no per-key mutex. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

### 2.3 GPU Pipeline

**Q66. Why CuPy rather than PyTorch/TensorFlow?**

**Answer:** CuPy is a drop-in NumPy replacement (no autograd, no graph). Index math is pure arithmetic on `(A-B)/(A+B)` so a CUDA array is sufficient. PyTorch would require migrating tensor semantics. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q67. Why is NDVI 3.5x faster on GPU but normalize only 1x?**

**Answer:** NDVI is bandwidth-bound and reduces via a fused expression - one kernel launch covers the whole 10980^2 scene. `normalize_to_01` requires a `min()`/`max()` reduction plus a transfer (the scalars cross PCIe), so kernel launch overhead and PCIe round-trip approach the CPU compute time. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q68. Why 2048x2048 chunk size in gpu_colormap?**

**Answer:** Two 10980^2 float32 bands + 10980^2 result ~= 1.4 GB, leaving only ~3 GB on a 4 GB GPU. The colormap produces RGB uint8 ~3x larger; chunking at 2048x2048 keeps VRAM bounded and matches PIL line offsets (`gpu.py:177-198`). GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q69. What is the role of free_gpu() between operations?**

**Answer:** CuPy's default memory pool caches allocations; without `cp.get_default_memory_pool().free_all_blocks()` (`gpu.py:68-72`) you accumulate orphan arrays during a long pipeline, eventually OOMing on a 4 GB card. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q70. When does the code fall back to CPU on GPU?**

**Answer:** Two triggers: (a) `mem['free'] < array_mb/1024 + 0.5` for `gpu_compute_index` (`gpu.py:93-95`); (b) any uncaught exception in the inner try/except - falls back to `_cpu_compute_index`. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q71. What does the min/max reduction on GPU cost in practice?**

**Answer:** `cp.min()`/`cp.max()` are reductions producing a single scalar. They require a kernel sync and have similar launch overhead to the compute step itself, which is why `normalize_to_01` ends up ~1x speedup despite being a simple affine transform. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q72. What's the VRAM budget assumption?**

**Answer:** RTX 2050 = 4 GB total. ~0.8 GB used by CUDA init/runtime => ~3.2 GB free. Two-band NDVI with result ~= 1.4 GB; colormap step is the biggest at ~3 GB in one shot, hence chunking. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q73. Why does the processing service have a 6 GB RSS cap on the host?**

**Answer:** Defense in depth - if a runaway CUDA allocation spills into CPU RAM via pinned-memory transfers, the cgroup OOM-kills the container (`docker-compose.yml:98-99`) instead of letting the laptop hang in swap. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

### 2.4 Change Detection & Severity

**Q74. What is the change-detection threshold and why 0.2?**

**Answer:** `|delta_index| > 0.2` per pixel classifies as significant. 0.2 is a heuristic (NDVI typically ranges -1..1 with healthy vegetation >0.4; a 0.2 shift is biologically meaningful). `services/change-service/app/core/detector.py`. Algo bit: `detector.py` 484 lines - threshold 0.2, scikit-image `label()` connected-components, shapely MultiPolygon, then WKT conversion writes `changes.geometry`. Severity + Open-Meteo context creates alerts for HIGH/CRITICAL. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/core/detector.py`

**Q75. How is severity computed?**

**Answer:** Weighted sum: `|veg_change|*0.40 + |water_change|*0.35 + |urban_change|*0.25`, scaled to percentage, capped at 100 (`severity.py:9-14`). Reference weights come from `settings.SEVERITY_*_WEIGHT`. Algo bit: `severity.py` 4-50 - weights 0.40 (vegetation) / 0.35 (water) / 0.25 (urban) sum to 1.0, multiplied by 100/50 to percent scale. Bands at 25/50/75 yield LOW/MEDIUM/HIGH/CRITICAL. Weather adjustment adds +5/+10/+8 based on drought_index >0.6, precip <10 mm, temp >35 deg C. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/core/severity.py`

**Q76. What are the severity bands?**

**Answer:** `<=25 LOW`, `<=50 MEDIUM`, `<=75 HIGH`, `>75 CRITICAL` (`severity.py:18-24`). Used downstream for auto-alert creation. Algo bit: `severity.py` 4-50 - weights 0.40 (vegetation) / 0.35 (water) / 0.25 (urban) sum to 1.0, multiplied by 100/50 to percent scale. Bands at 25/50/75 yield LOW/MEDIUM/HIGH/CRITICAL. Weather adjustment adds +5/+10/+8 based on drought_index >0.6, precip <10 mm, temp >35 deg C. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/core/severity.py`

**Q77. How does weather context adjust severity?**

**Answer:** `adjust_severity_for_weather` (`severity.py:27-51`) adds up to +10 (heavy drought + veg loss), +5 (drought + moderate loss), +8 (precip<10 mm + heavy loss), +5 (heat >35 C + loss). Algo bit: `severity.py` 4-50 - weights 0.40 (vegetation) / 0.35 (water) / 0.25 (urban) sum to 1.0, multiplied by 100/50 to percent scale. Bands at 25/50/75 yield LOW/MEDIUM/HIGH/CRITICAL. Weather adjustment adds +5/+10/+8 based on drought_index >0.6, precip <10 mm, temp >35 deg C. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/core/severity.py`

**Q78. What is the drought index formula?**

**Answer:** Computed inside change-service from Open-Meteo historical precipitation/deficit. Threshold logic in `severity.py:35-49`: drought_index>0.6 + veg<-10 => +10; >0.4 + veg<-5 => +5; precip<10 + veg<-15 => +8. Algo bit: `severity.py` 4-50 - weights 0.40 (vegetation) / 0.35 (water) / 0.25 (urban) sum to 1.0, multiplied by 100/50 to percent scale. Bands at 25/50/75 yield LOW/MEDIUM/HIGH/CRITICAL. Weather adjustment adds +5/+10/+8 based on drought_index >0.6, precip <10 mm, temp >35 deg C. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/core/severity.py`

**Q79. What role does scikit-image.label play?**

**Answer:** Connected-components labeling on the threshold mask produces discrete change regions. Each label is then vectorized to a polygon via shapely, persisted as MultiPolygon WKT in `changes.geometry`. Algo bit: `detector.py` 484 lines - threshold 0.2, scikit-image `label()` connected-components, shapely MultiPolygon, then WKT conversion writes `changes.geometry`. Severity + Open-Meteo context creates alerts for HIGH/CRITICAL. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/core/detector.py`

**Q80. When are alerts auto-created?**

**Answer:** HIGH and CRITICAL severities are flagged in the change row. Alerts rows are inserted with `severity`, `message`, `read=False`. See `STATUS.md` 'Auto-Alert'. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md` 'Auto-Alert'

### 2.5 Microservices & Reliability

**Q81. How do services find each other?**

**Answer:** Environment variables - `SATELLITE_SERVICE_URL=http://satellite-service:8001`, etc. Express gateway uses these to proxy. No service registry; container DNS suffices within Compose. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q82. What happens if the change service is down when processing computes?**

**Answer:** Nothing - they're independent. Processing writes cached arrays; a future change request can retry. No compensating transactions. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/`

**Q83. What is the failure mode if the Qdrant container is down?**

**Answer:** Today, nothing depends on Qdrant - RAG is stubbed. In Phase 6 this would block `/rag/query`. Stub bit: rag-service - currently returns hardcoded canned strings (`rag.py:30-83`). Real BGE-M3 + Qdrant wiring is Phase 6 work. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/rag-service/app/routes/rag.py`

**Q84. How does the gateway handle a downstream timeout?**

**Answer:** No explicit timeout override shown in `proxies/*`. Default Node http-proxy timeouts apply; long GPU calls (~60s) need either an explicit timeout bump or streaming responses (`StreamingResponse` in `processing.py` for `/full_png`). To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/proxies/processing.js`

**Q85. Are routes idempotent?**

**Answer:** UPSERT on `satellite_images` is idempotent (`ON CONFLICT (image_id) DO UPDATE`). Each FastAPI endpoint accepts an idempotency key implicitly via `image_id`, but no explicit `Idempotency-Key` header support. DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/database.py`

**Q86. Is there circuit-breaking between gateway and downstream?**

**Answer:** No. A retry budget is not configured. A single slow request would consume a slot in the rate limiter (100/min/IP). Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

### 2.6 Auth & Security

**Q87. What is the JWT secret source?**

**Answer:** `process.env.JWT_SECRET` env (`middleware/auth.js:11`). In default compose: `geowatch_jwt_secret_2026`. 24h expiry. Auth bit: `services/express-gateway/src/middleware/auth.js` is 28 lines - `jwt.verify`, `Bearer` parse, and `authorize(...roles)` form the entire RBAC layer. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/middleware/auth.js`

**Q88. How is the Drive OAuth refresh token managed?**

**Answer:** Persisted to `credentials/google_token.json` in the satellite-service. `google_drive_reauth.py` is a CLI for friendly re-auth. On `invalid_grant`, the token is quarantined and a re-auth flow is required. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/google_drive_reauth.py`

**Q89. Why are bcrypt hashes stored in the initial migration?**

**Answer:** `001_initial_schema.sql:115` seeds the admin password for demo. In production the user-creation endpoint hashes via bcrypt at runtime. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

**Q90. Are passwords hashed with a cost factor?**

**Answer:** Bcrypt `$2a$10$...` (10 rounds). Sufficient for demos; production should be 12+. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

**Q91. What's the CORS configuration?**

**Answer:** Locked to `CORS_ORIGIN` (`http://localhost:3000` default) per `server.js:26`. `crossOriginResourcePolicy` is `cross-origin` for asset access. Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q92. What happens when a JWT expires?**

**Answer:** `jwt.verify` throws -> middleware returns `401 {"error":"Invalid token"}`. The frontend sends the user to `/login` (per AuthGuard pattern). Auth bit: `services/express-gateway/src/middleware/auth.js` is 28 lines - `jwt.verify`, `Bearer` parse, and `authorize(...roles)` form the entire RBAC layer. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/middleware/auth.js`

**Q93. How is SQL injection prevented?**

**Answer:** `psycopg2` cursor uses parameterised queries (`%s` substitution). Routes don't interpolate user strings into SQL directly. DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/*/app/core/database.py`

### 2.7 Production & Deployment Tradeoffs

**Q94. Why Oracle Cloud Always-Free (4 cores, 24 GB RAM)?**

**Answer:** Free-tier compute cap is generous for a single instance. The compose stack is ~1.8 GB ~ trivial. Production swap would be one VM replacement; no code changes. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `ARCHITECTURE.md` §7

**Q95. Why Vercel for the frontend?**

**Answer:** Next.js App-Router fits Vercel's edge runtime; hobby plan serves static export fast globally. Docker would be unnecessary. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `ARCHITECTURE.md` §7

**Q96. Why is Phase 7 (Agent System) listed but not implemented?**

**Answer:** RAG/Report services are stubs; an Agent (Planner->Retriever->Reporter) needs real RAG context to be useful. Build order: complete RAG -> LLM report -> agents. Stub bit: rag-service - currently returns hardcoded canned strings (`rag.py:30-83`). Real BGE-M3 + Qdrant wiring is Phase 6 work. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/rag-service/app/routes/rag.py`

**Q97. What's the Qdrant free-tier budget?**

**Answer:** 1 GB memory (`ARCHITECTURE.md` §7.1). 768-dim float32 vectors x ~1k docs x 3 KB/vector ~= 3 MB usable; budget is mostly index overhead. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `ARCHITECTURE.md` §7.1

**Q98. What does the project lack compared to a production-grade SaaS?**

**Answer:** No circuit breakers, no distributed tracing, no Prometheus metrics, no structured request logs beyond `morgan`, no per-route slow-query logging, no UPSERT-level idempotency-key support, no rate-limiter on service proxies (only `/api/*`). Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q99. Why is Cloudflare R2 mentioned in architecture but absent in code?**

**Answer:** Future-proofing - R2 will eventually replace Drive for per-image assets at scale (Phase 8 / `docker-compose.yml:148-150` still has placeholder env vars). Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q100. What is the highest-risk single point of failure?**

**Answer:** Google Drive OAuth + the satellite-service. If Google's tokens expire or the OAuth flow stalls, no new scenes can be downloaded. The `google_drive_reauth.py` script exists precisely to mitigate this without container rebuilds. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/google_drive_reauth.py`


---

## Section 3 - CS Fundamentals (Q101-Q155)

### 3.1 OS & Memory

**Q101. What is tmpfs? Compare to a Docker named volume.**

**Answer:** tmpfs is a RAM-backed filesystem - pages live in volatile memory; on container stop, contents vanish. Docker named volumes are persisted on host filesystem (overlay or bind mount). For ephemeral scratch tied to container lifecycle, tmpfs is faster and self-cleaning. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q102. What happens if a container's tmpfs fills up?**

**Answer:** ENOSPC is returned by `write()`. The container's process typically exits with an exception. Compose mounts cap at 2/4 GB (`docker-compose.yml:66,91,116`); processing writes ~460 MB float32 + ~45 MB zstd per scene. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q103. Why is OMP_NUM_THREADS=4 set in processing-service env?**

**Answer:** OpenMP / BLAS in NumPy, GDAL, scikit-image uses all cores by default - left unchecked on a 4-8 core laptop it would thrash the GPU and CPU budget. Setting to 4 caps parallelism to leave headroom for FastAPI's threadpool. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q104. Why is OPENBLAS_NUM_THREADS=4 ALSO set?**

**Answer:** OpenBLAS is a separate BLAS implementation and has its own thread pool; without setting it, matmul and GEMM calls could spawn a second pool of threads, exceeding core count and degrading cache locality. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q105. What is --dns-result-order=ipv4first?**

**Answer:** A Node.js flag (Node 17+) that prefers A records over AAAA when resolving DNS. Neon returns AAAA records that Docker on some Windows hosts mishandles, hanging the connection. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q106. What is the cgroup memory limit and why Docker OOM-kills rather than letting the process swap?**

**Answer:** Docker OOM-killer invokes the kernel OOM-killer when a container exceeds `memory: 6G`. Letting the process swap would degrade the laptop and mask the bug. A 10980^2 float32 array at 460 MB x 3 (input + result + copy) plus zstd dictionary can spike above RSS. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

### 3.2 Networking

**Q107. What does crossOriginResourcePolicy: cross-origin enable?**

**Answer:** It allows the browser to load cross-origin resources (images/tiles) from the gateway without CORP errors. Without it, the Vercel-hosted frontend could not consume `image/png` from `localhost:8002`. Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q108. Why use Bearer tokens instead of cookies?**

**Answer:** Bearer tokens fit naturally into service-to-service calls (gateway->FastAPI). Cookies require CSRF protection; Bearer with JWT is simpler for SPAs and avoids SameSite/Secure concerns when frontend and API are on different origins. Auth bit: `services/express-gateway/src/middleware/auth.js` is 28 lines - `jwt.verify`, `Bearer` parse, and `authorize(...roles)` form the entire RBAC layer. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/middleware/auth.js`

**Q109. What is the TLS handshake for Neon Postgres?**

**Answer:** Standard TLS 1.2/1.3 with a CA certificate. `sslmode=require` is the typical psycopg2 setting. Mismatched CAs produce a long handshake timeout rather than a clean error. DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/*/app/core/database.py`

**Q110. What is the family:4 flag in Node's pg client?**

**Answer:** Restricts DNS resolution to IPv4. Prevents wrapping the connection in IPv6 sockets which Docker's userland proxy sometimes mishandles on Windows hosts. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/db.js`

**Q111. Why does the gateway mount proxies *before* express.json()?**

**Answer:** Proxy body forwarding must pass through raw; if `express.json()` parses first, the body may be consumed/unforwardable for a downstream `httpx.post(json=...)` call. Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q112. What is the difference between cors({origin}) and cors({origin:'*'})?**

**Answer:** Exact origin with `credentials: true` blocks CSRF issues and matches `helmet` defaults. A wildcard star cannot be combined with `credentials: true` per spec (browsers reject the response). Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

### 3.3 Databases

**Q113. What is UPSERT in PostgreSQL?**

**Answer:** `INSERT ... ON CONFLICT (key) DO UPDATE SET ...`. If the unique key already exists, runs an UPDATE instead of erroring. Used at `services/satellite-service/app/core/database.py:161` for `store_satellite_image`. DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/database.py`

**Q114. What is JSONB and how does it differ from JSON?**

**Answer:** JSONB is binary JSON - keys are deduplicated, whitespace not preserved, GIN-indexable. JSON stores raw text. JSONB is the right choice for query/merge patterns like our workflow audit trail. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

**Q115. What does (metadata - 'drive_id') do?**

**Answer:** Removes a single key from a JSONB. Used to wipe `drive_id` while leaving all other keys (`cleanup_status`, `cleanup_at`, `freed_bytes`) intact. Implemented at `services/satellite-service/app/core/database.py:204`. DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/database.py`

**Q116. What does the || operator do on JSONB?**

**Answer:** Concatenation - right-hand JSON keys overwrite left-hand keys. Used to splice in audit markers without rewriting the whole JSONB. DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` (the tuple that protects UPSERT writes), the `INSERT ... ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` merge with `jsonb_build_object`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/database.py`

**Q117. What is a GIST index?**

**Answer:** Generalized Search Tree - supports 2D containment/overlap queries on geometry. `001_initial_schema.sql:30` uses `USING GIST(coordinates)` so `ST_Intersects` queries are sub-millisecond. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

**Q118. Why is ST_Centroid(coordinates) not a column?**

**Answer:** It's a function call on the geometry column. An earlier bug used a non-existent `centroid` column (`STATUS.md` 'Bug Fixes Applied'). Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md`

**Q119. Why are FKs ON DELETE CASCADE for regions but ON DELETE SET NULL for reports?**

**Answer:** Deleting a region should remove its children (changes, alerts). But reports may have historical value - so reports outlive a region deletion. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/`

**Q120. Why use SERIAL primary keys instead of UUIDs?**

**Answer:** SERIAL is cheaper to store (4 bytes vs 16) and faster for joins, but exposes row counts. Given B2B-only dashboard, this is acceptable; UUIDs would matter for multi-tenant sharding. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

### 3.4 Concurrency & Async

**Q121. Why does FastAPI use async def?**

**Answer:** To leverage asyncio for I/O-bound awaits (httpx calls to Copernicus/Open-Meteo, Ollama later). GPU work runs in the threadpool because CPU/GPU-bound; `def` (sync) routes run in the same default pool. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/*/app/routes/*.py`

**Q122. What is the FastAPI threadpool, default size?**

**Answer:** `anyio` worker thread pool - default 40 threads. Sync def routes and blocking calls execute on it; an unbounded sync workload can starve it. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/*/app/routes/*.py`

**Q123. Why chunked GPU work rather than fully streaming?**

**Answer:** GPU work has launch overhead; batches amortize launch + PCIe. Streaming per-row would be slower than single big kernels. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

**Q124. How does httpx.AsyncClient differ from requests?**

**Answer:** httpx supports async/await, HTTP/2, and timeouts out of the box. Used for proxying between FastAPI services. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/*/app/routes/*.py`

**Q125. Why does the gateway use helmet?**

**Answer:** Helmet sets secure-response headers (X-Frame-Options, X-Content-Type-Options, etc.) to mitigate common client-side attacks. Pre-render for SPA hosts is usually enough. Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

### 3.5 Compression & Encoding

**Q126. What is zstd and why is it appropriate for float32 satellite arrays?**

**Answer:** zstd (Zstandard) is a fast LZ77-family codec with entropy post-pass. Dictionary mode helps structured data; on float32 NDVI (predictable per-tile values) it hits the cited ~10:1 ratio. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md` 'Computed Indices'

**Q127. Why float32 instead of float16?**

**Answer:** Spectral indices fit in float16 range, but rasterio returns float32 by default. Conversion saves 2x but adds CPU. Decision deferred unless memory becomes critical. Compute bit: `compute.py` lines 23-90 host the three index formulas and the `LinearSegmentedColormap` RGB lookups. `index_to_image` emits a single PNG; `generate_tiles` emits ~1849 256x256 tiles for a full 10980x10980 scene. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/compute.py`

**Q128. Why is BYTEA used for arrays instead of a separate table of (x,y,value)?**

**Answer:** Cardinality is high - a 10980^2 array has 120M cells. Storing rows would be 120M x overhead; BYTEA collapses the entire scene into one blob. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/004_computed_indices.sql`

**Q129. What does the +1e-10 epsilon cost in storage?**

**Answer:** Negligible - it's a per-pixel scalar add, not stored. GPU bit: open `services/processing-service/app/core/gpu.py` - CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, the `_estimate_array_mb` heuristic drives chunking, and the +1e-10 epsilon in the denominator avoids div-by-zero on dark pixels. Tile loop at 2048x2048 chunks preserves the 4GB card. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/core/gpu.py`

### 3.6 Caching Strategies

**Q130. What is a write-through cache?**

**Answer:** Write goes to cache and DB synchronously. Here, `computed_indices` is written after compute but before returning to client - guarantees the next read sees it. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q131. What is a read-through cache?**

**Answer:** Cache miss falls through to source and repopulates. `load_computed_index` does not do this automatically - it returns from cache or raises; recompute is triggered by the caller. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q132. Why no Redis here?**

**Answer:** Cost (managed Redis costs $); overhead (extra network); no cross-process invalidation need (services run as a single deployment). To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/*`

**Q133. What is the cache-stampede risk in this design?**

**Answer:** A user clicks Process N times in parallel -> N concurrent GPU jobs for the same image. Mitigation: in-process futures could be deduped; absent; today, last writer wins. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q134. What is the 'no LRU' implication?**

**Answer:** `computed_indices` is unbounded - every processed image keeps its 45 MB. After 100 scenes, ~4.5 GB in Neon. Free tier is 0.5 GB, so quota-exhaust failure mode is lurking. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/004_computed_indices.sql`

### 3.7 ML / Vector Search

**Q135. Why 768-dim embeddings?**

**Answer:** Sentence-transformer dimension locked at training time (BERT-base 768). BGE-M3 is multilingual and uses 1024; if staying sub-1 GB Qdrant, 768 is a sweet spot. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/rag-service/requirements.txt`

**Q136. Why BM25 + vector (hybrid) instead of pure vector search?**

**Answer:** BM25 catches exact symbolic terms (region names, 'drought'); vector catches semantic paraphrases. Reciprocal Rank Fusion (RRF) merges ranks. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md` 'Phase 6'

**Q137. What is the cosine-vs-dot-product decision?**

**Answer:** Cosine normalizes for magnitude; dot is faster. With normalized embeddings (unit-length), they're equivalent. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/rag-service/`

**Q138. What is the float-quantization tradeoff?**

**Answer:** Quantizing to int8 halves storage and speeds distance compute ~4x but loses ~1-2% recall. Acceptable for 1 GB budgets. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/rag-service/`

**Q139. Why are stub RAG endpoints returning canned text?**

**Answer:** Phase 6 hardcoded outputs let frontend integration tests run before real embeddings are wired. The 'Amazon deforestation' string in `services/rag-service/app/routes/rag.py:51` is the test fixture. Stub bit: rag-service - currently returns hardcoded canned strings (`rag.py:30-83`). Real BGE-M3 + Qdrant wiring is Phase 6 work. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/rag-service/app/routes/rag.py`

### 3.8 Containerization

**Q140. What does deploy.resources.reservations.devices do?**

**Answer:** Pins a GPU device to the service. Without it, Docker hides GPUs. With it, the nvidia container runtime injects `/dev/nvidia*` and sets `NVIDIA_VISIBLE_DEVICES`. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q141. Why is the base image nvidia/cuda:12.4.1-devel-ubuntu22.04?**

**Answer:** `-devel` includes nvcc and CUDA headers so cupy-cuda12x's JIT-compiled kernels can compile at first import. A `-runtime` image would force prebuilt binaries only. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q142. What does the healthcheck on Qdrant do?**

**Answer:** Periodic GET `/health` - Compose uses exit code to gate dependent services. Without it, dependent containers might start before Qdrant is serving. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q143. Why bind-mount credentials/ into every service that needs Drive?**

**Answer:** The OAuth token file is shared across satellite/processing/change/report uploads - bind-mount avoids duplicating secrets. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`

**Q144. What is the role of .dockerignore?**

**Answer:** Excludes `node_modules`, `.git`, build artifacts from the build context - speeds up `docker build` by orders of magnitude. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/*/.dockerignore`

### 3.9 Distributed Systems

**Q145. What is eventual consistency in this system?**

**Answer:** A successful `/process/indices` writes cache first, then deletes Drive ZIP. If the container crashes mid-delete, the cleanup_status stays None - but the cache is intact. Next compute sees cache hit and re-issues delete attempt. Route bit: `services/processing-service/app/routes/processing.py` - search for `has_computed_index_for` (338), `load_computed_index` (260), `get_spectral_index_records` (385), `mark_zip_cleaned_up` (352), and `_cleanup_copernicus_zip` (980). Together they define the slow-vs-fast path and the JSONB audit trail. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/processing-service/app/routes/processing.py`

**Q146. Why is there no Saga coordinator?**

**Answer:** No multi-service write spans more than two services. Adding a saga would be over-engineering for the current footprint. To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/*`

**Q147. What is the missing observability?**

**Answer:** No OpenTelemetry traces, no Prometheus metrics, no per-route latency histograms. `morgan combined` logs give access logs but no business metrics. Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q148. What is the risk of moving from Drive-only to multi-region?**

**Answer:** Drive quotas are global-per-account, not per-region. Multi-region deployment would have to shard workspaces; compliance regimes (HIPAA-equivalents for satellite imagery) introduce new audit barriers. Doc bit: STATUS.md and ARCHITECTURE.md are the canonical phase-by-phase records. v1.3 covers Phase 5++ Drive-only / RAM-only hardening. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `STATUS.md`

### 3.10 Security

**Q149. Why is the admin password seeded in plain migration SQL?**

**Answer:** Demo convenience. Production migrations should accept hashes from a vault via env-var digest, never hard-coded. Schema bit: read the SQL migration - the CREATE TABLE lines define every column discussed in interview answers. GiST index on `regions.coordinates` and JSONB audit fields on `satellite_images.metadata` are the architectural decisions. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `database/migrations/001_initial_schema.sql`

**Q150. What is the threat model of the geo data flowing through Open-Meteo?**

**Answer:** Open-Meteo is fetched server-side via httpx, so the browser never proxies weather data - limiting XSS surface area. Still, body of error responses must be JSON-only (FastAPI default). To study this: trace the request path end-to-end via `docker-compose.yml`, then the cited doc, then the code. README/STATUS/ARCHITECTURE give intent; routes show the API; core modules reveal the GPU/algorithmic body. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/change-service/app/routes/weather.py`

**Q151. What is a potential XSS vector on the MapView?**

**Answer:** Pop-up HTML rendering region names, dates, change messages. If any of these contain user-supplied strings, an attacker could inject `<script>` via `/api/regions POST`. Mitigation: render with React (escapes by default) instead of `L.popup().setContent(htmlString)`. UI bit: `apps/frontend/src/app/map/page.tsx` 2374 lines - the per-row `imageStates` map, `handleViewAnalysis`, and `LAYER_TO_INDEX` opacity/z values drive stack of NDWI/NDVI/NDBI ImageOverlays in `MapView.tsx`. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `apps/frontend/src/components/MapView.tsx`

**Q152. Why is Helmet crossOriginResourcePolicy set to cross-origin?**

**Answer:** To permit Leaflet tile PNGs to load cross-origin without CORP rejection. Setting `same-site` would have broken map rendering. Gateway bit: `server.js` - 7 `/api/*` routers + 5 service proxies mounted BEFORE `express.json()`; helmet+cors+morgan+rateLimiter in middleware chain; /api/ rate limit hits 100/min per IP. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/server.js`

**Q153. Why is no CSRF token used?**

**Answer:** Auth is via Bearer (not cookie). CSRF applies to cookie-bearing requests. With Bearer + Authorization header, requests must explicitly include the token, mitigating CSRF by default. Auth bit: `services/express-gateway/src/middleware/auth.js` is 28 lines - `jwt.verify`, `Bearer` parse, and `authorize(...roles)` form the entire RBAC layer. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/express-gateway/src/middleware/auth.js`

**Q154. What does the rotation of the OAuth refresh token imply?**

**Answer:** Each refresh revokes the prior refresh - losing the saved `google_token.json` mid-deploy means hard re-auth. CI must never delete that JSON. Storage bit: `core/storage.py` - `DriveUploader.upload` and `delete_file` (~325-380); the OAuth `invalid_grant` quarantine path triggers a re-auth flow. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `services/satellite-service/app/core/storage.py`

**Q155. What is the minimum secure production override?**

**Answer:** Strong JWT secret (32+ bytes random), bcrypt rounds=12, CORS_ORIGIN locked to actual Vercel URL, helmet defaults left on, Google OAuth client restricted to Drive app scope, kill the seeded admin user before go-live. Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs mounts (2/4/2 GB), 1 GPU reserved for processing, JWT/CORS/volume env vars - one page to memorise. Tradeoff / failure-mode: most answers in this codebase carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB Drive free quota, R2 placeholder env vars, neon 0.5 GB DB cap, 100 req/min rate limit, Phase 5++ UPSERT preservation rules - flip the answer when violated (e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). Naming the failure-mode increases interview scores materially. Interview framing: anchor with the cited file:line, name the function/column/env knob, then connect to a user-visible signal - the row chip color, the Open-Meteo-tagged alert, the cached-vs-slow GPU path, or the freed Drive bytes. Showing both happy path and audit trail demonstrates operational maturity.

**References:** `docker-compose.yml`, `.env.example`

---

## Reference Paths


- `services/satellite-service/app/core/database.py:105-205` - UPSERT + audit-trail logic
- `services/satellite-service/app/routes/satellite.py` - endpoints, ZIP cleanup
- `services/processing-service/app/core/gpu.py` - CuPy, chunking, fallback
- `services/processing-service/app/core/compute.py` - NDVI/NDWI/NDBI, colormap
- `services/processing-service/app/core/config.py` - all env knobs
- `services/processing-service/app/routes/processing.py:260,338,352,385,411,426,980` - cache helpers + cleanup
- `services/change-service/app/core/severity.py` - severity scoring + weather adjustment
- `services/express-gateway/src/server.js` - middlewares, proxies, routing
- `services/express-gateway/src/middleware/auth.js` - JWT verification
- `services/rag-service/app/routes/rag.py` - Phase 6 stub, canned responses
- `services/report-service/app/routes/report.py` - Phase 6 stub, canned report
- `database/migrations/001_initial_schema.sql` - 7 tables, PostGIS, FK
- `database/migrations/004_computed_indices.sql` - array caching tables
- `docker-compose.yml` - 7 services, tmpfs, GPU reservation
- `STATUS.md`, `ARCHITECTURE.md`, `GPU_IMPLEMENTATION_REPORT.md`
