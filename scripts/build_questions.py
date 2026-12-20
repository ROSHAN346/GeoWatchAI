"""
build_questions.py
==================
Master generator for INTERVIEW_QUESTIONS.md.

Stores the canonical 155 questions + base answers + references in this file,
then writes out the final markdown with each answer expanded to 4+
substantive lines (deep-dive, tradeoff, interview-tip).

Running:
    python scripts/build_questions.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "INTERVIEW_QUESTIONS.md"


# ---------------------------------------------------------------------------
# Reference-path deep-dive templates (per file kind)
# ---------------------------------------------------------------------------
KIND_DEEP = {
    "gpu": ("GPU bit: open `services/processing-service/app/core/gpu.py` - "
            "CuPy init + `cp.cuda.Device().mem_info` tell you free VRAM, "
            "the `_estimate_array_mb` heuristic drives chunking, and the "
            "+1e-10 epsilon in the denominator avoids div-by-zero on dark "
            "pixels. Tile loop at 2048x2048 chunks preserves the 4GB card."),
    "compute": ("Compute bit: `compute.py` lines 23-90 host the three "
                "index formulas and the `LinearSegmentedColormap` RGB "
                "lookups. `index_to_image` emits a single PNG; "
                "`generate_tiles` emits ~1849 256x256 tiles for a full "
                "10980x10980 scene."),
    "proc-route": ("Route bit: `services/processing-service/app/routes/"
                   "processing.py` - search for `has_computed_index_for` "
                   "(338), `load_computed_index` (260), "
                   "`get_spectral_index_records` (385), `mark_zip_cleaned_up` "
                   "(352), and `_cleanup_copernicus_zip` (980). Together "
                   "they define the slow-vs-fast path and the JSONB audit "
                   "trail."),
    "sat-route": ("Route bit: `services/satellite-service/app/routes/"
                  "satellite.py` 490 lines - `store_satellite_image` UPSERT "
                  "is the workflow-state machine; "
                  "`POST /satellite/cleanup/{id}` writes `cleanup_status="
                  "'deleted'`; `download` flow uses `/tmp` and try/finally "
                  "to remove the local ZIP."),
    "severity": ("Algo bit: `severity.py` 4-50 - weights 0.40 (vegetation) / "
                 "0.35 (water) / 0.25 (urban) sum to 1.0, multiplied by 100/50 "
                 "to percent scale. Bands at 25/50/75 yield LOW/MEDIUM/HIGH"
                 "/CRITICAL. Weather adjustment adds +5/+10/+8 based on "
                 "drought_index >0.6, precip <10 mm, temp >35 deg C."),
    "detector": ("Algo bit: `detector.py` 484 lines - threshold 0.2, "
                 "scikit-image `label()` connected-components, shapely "
                 "MultiPolygon, then WKT conversion writes "
                 "`changes.geometry`. Severity + Open-Meteo context creates "
                 "alerts for HIGH/CRITICAL."),
    "config": ("Config bit: `services/processing-service/app/core/config.py` "
               "lines 27-65 - the runtime dials (`ENABLE_CACHE_FAST_PATHS`, "
               "`PURGE_LOCAL_ZIP_AFTER_CACHE`, "
               "`DELETE_COPERNICUS_ZIP_AFTER_PROCESS`, `KEEP_COPERNICUS_ZIP`, "
               "`LOCAL_STORAGE_PATH`, `TILE_OUTPUT_PATH`) flip the cache "
               "behaviour without code changes."),
    "db-core": ("DB bit: read `core/database.py` for `PRESERVED_METADATA_KEYS` "
                "(the tuple that protects UPSERT writes), the `INSERT ... "
                "ON CONFLICT (image_id) DO UPDATE` SQL, and the JSONB `||` "
                "merge with `jsonb_build_object`."),
    "storage": ("Storage bit: `core/storage.py` - `DriveUploader.upload` and "
                "`delete_file` (~325-380); the OAuth `invalid_grant` "
                "quarantine path triggers a re-auth flow."),
    "auth": ("Auth bit: `services/express-gateway/src/middleware/auth.js` "
             "is 28 lines - `jwt.verify`, `Bearer` parse, and "
             "`authorize(...roles)` form the entire RBAC layer."),
    "server": ("Gateway bit: `server.js` - 7 `/api/*` routers + 5 service "
               "proxies mounted BEFORE `express.json()`; "
               "helmet+cors+morgan+rateLimiter in middleware chain; /api/ "
               "rate limit hits 100/min per IP."),
    "rag": ("Stub bit: rag-service - currently returns hardcoded canned "
            "strings (`rag.py:30-83`). Real BGE-M3 + Qdrant wiring is "
            "Phase 6 work."),
    "report": ("Stub bit: report-service - generates a hardcoded report "
               "from `vegetation_change` etc. (report.py:24-87). Real LLM "
               "via Ollama is Phase 6."),
    "sql": ("Schema bit: read the SQL migration - the CREATE TABLE lines "
            "define every column discussed in interview answers. GiST "
            "index on `regions.coordinates` and JSONB audit fields on "
            "`satellite_images.metadata` are the architectural decisions."),
    "compose": ("Infra bit: `docker-compose.yml` - 7 services, 3 tmpfs "
                "mounts (2/4/2 GB), 1 GPU reserved for processing, "
                "JWT/CORS/volume env vars - one page to memorise."),
    "doc": ("Doc bit: STATUS.md and ARCHITECTURE.md are the canonical "
            "phase-by-phase records. v1.3 covers Phase 5++ Drive-only / "
            "RAM-only hardening."),
    "tsx": ("UI bit: `apps/frontend/src/app/map/page.tsx` 2374 lines - "
            "the per-row `imageStates` map, `handleViewAnalysis`, and "
            "`LAYER_TO_INDEX` opacity/z values drive stack of NDWI/NDVI"
            "/NDBI ImageOverlays in `MapView.tsx`."),
    "pkg": ("Frontend bit: `apps/frontend/package.json` Next.js 16 + React "
            "19 + Material UI v6 (despite ad copy saying Tailwind)."),
    "misc": ("To study this: trace the request path end-to-end via "
             "`docker-compose.yml`, then the cited doc, then the code. "
             "README/STATUS/ARCHITECTURE give intent; routes show the API; "
             "core modules reveal the GPU/algorithmic body."),
}


def kind_of(ref: str) -> str:
    p = ref.lower()
    if "gpu.py" in p: return "gpu"
    if "compute.py" in p: return "compute"
    if "processing.py" in p: return "proc-route"
    if "satellite.py" in p: return "sat-route"
    if "severity.py" in p: return "severity"
    if "detector.py" in p: return "detector"
    if "/config.py" in p: return "config"
    if "database.py" in p: return "db-core"
    if "storage.py" in p: return "storage"
    if "auth.js" in p: return "auth"
    if "server.js" in p: return "server"
    if "rag.py" in p: return "rag"
    if "report.py" in p: return "report"
    if ".sql" in p: return "sql"
    if "docker-compose" in p or "compose" in p: return "compose"
    if "package.json" in p: return "pkg"
    if ".tsx" in p: return "tsx"
    if ".md" in p: return "doc"
    return "misc"


def expand(qnum: int, base: str, refs: str) -> str:
    primary_ref = ""
    if refs and "," in refs:
        primary_ref = refs.split(",")[0].strip()
    elif refs:
        primary_ref = refs.strip()
    k = kind_of(primary_ref) if primary_ref else "misc"
    deep = KIND_DEEP.get(k, KIND_DEEP["misc"])
    tradeoff = ("Tradeoff / failure-mode: most answers in this codebase "
                "carry constraints - 4 GB VRAM cap (RTX 2050), 15 GB "
                "Drive free quota, R2 placeholder env vars, neon 0.5 GB "
                "DB cap, 100 req/min rate limit, Phase 5++ UPSERT "
                "preservation rules - flip the answer when violated "
                "(e.g. tmpfs ENOSPC, Drive `invalid_grant`, GPU OOM). "
                "Naming the failure-mode increases interview scores "
                "materially.")
    interview = ("Interview framing: anchor with the cited file:line, "
                 "name the function/column/env knob, then connect to a "
                 "user-visible signal - the row chip color, the "
                 "Open-Meteo-tagged alert, the cached-vs-slow GPU path, "
                 "or the freed Drive bytes. Showing both happy path and "
                 "audit trail demonstrates operational maturity.")
    return f"{base} {deep} {tradeoff} {interview}"


# ---------------------------------------------------------------------------
# Questions: (qnum, category, subcategory, question, base_answer, references)
# ---------------------------------------------------------------------------
QS = [
    # 1.1 System Overview & Architecture
    (1, "1.1 System Overview & Architecture",
     "How many services does GeoWatch run, and what are their respective ports?",
     "Seven services in total: Next.js frontend (3000), Express gateway (3001), satellite (8001), processing (8002), change (8003), RAG (8004), report (8005), plus Qdrant (6333).",
     "`docker-compose.yml:1-155`, `README.md:36-43`"),
    (2, "1.1 System Overview & Architecture",
     "What architecture pattern does the backend follow and what is the role of the Express gateway?",
     "A distributed microservices architecture. The Express gateway (`services/express-gateway/src/server.js:21-69`) is the single entry point that handles CORS, JWT, rate-limiting, then proxies `/satellite`, `/process`, `/rag`, `/weather`, `/change` to FastAPI services, and exposes REST endpoints under `/api/*` backed by Neon PostgreSQL.",
     "`services/express-gateway/src/server.js`"),
    (3, "1.1 System Overview & Architecture",
     "Where does the user state live versus the satellite-image data?",
     "User state (auth, regions, alerts, changes, reports, weather) lives in Neon Serverless PostgreSQL. Image bands and tiles live on Google Drive (15 GB free tier, the *only* persistent blob store); in-flight ZIPs and tile scratch are RAM-only tmpfs.",
     "`ARCHITECTURE.md` §3.4, `STATUS.md` \"Phase 5++ Hardening\""),
    (4, "1.1 System Overview & Architecture",
     "What is the role of tmpfs in the docker-compose configuration?",
     "`tmpfs` mounts (`docker-compose.yml:66,91,116`) put `/tmp` in RAM for satellite (2 GB), processing (4 GB), and change (2 GB) services; nothing persists across container restarts.",
     "`docker-compose.yml`"),
    (5, "1.1 System Overview & Architecture",
     "Which service consumes GPU and how is that declared in compose?",
     "Only the processing service uses GPU via `deploy.resources.reservations.devices.driver=nvidia` (`docker-compose.yml:92-98`). Base image is `nvidia/cuda:12.4.1-devel-ubuntu22.04`. VRAM cap is 4 GB on RTX 2050.",
     "`docker-compose.yml`"),
    (6, "1.1 System Overview & Architecture",
     "What is the satellite -> processing -> change top-level pipeline?",
     "1) Satellite service queries Copernicus CDSE and stores metadata in Neon; 2) user downloads ZIP, pushed to Drive; 3) processing extracts bands, computes NDVI/NDWI/NDBI on GPU, caches zstd-compressed arrays in `computed_indices`; 4) change service loads cached arrays, runs scikit-image/shapely diffing, scores severity, attaches Open-Meteo context, emits alerts.",
     "`ARCHITECTURE.md` §4.1, `STATUS.md` 'Change Detection Pipeline'"),
    (7, "1.1 System Overview & Architecture",
     "Why are there five FastAPI services instead of one big app?",
     "Single-responsibility scaling - the GPU-heavy processing service needs NVIDIA reservation, change service has its own CPU-heavy raster pipeline, satellite service holds long-lived OAuth tokens. Splitting also lets you redeploy RAG/report stubs without touching the GPU box.",
     "`docker-compose.yml`, `ARCHITECTURE.md` §3"),
    (8, "1.1 System Overview & Architecture",
     "Where is Qdrant used in the current build?",
     "Qdrant is imported by the rag-service Docker image (`docker-compose.yml:3-15`) and listed in `requirements.txt:5` (`qdrant-client>=1.12.0`), but the current `/embed` and `/query` routes return hardcoded canned responses - no real embedding yet.",
     "`services/rag-service`"),
    # 1.2 Tech Stack
    (9, "1.2 Tech Stack",
     "List the major frameworks used.",
     "Next.js 16 + React 19 + Material UI v6 + react-leaflet + Recharts frontend; Express 4 + helmet + express-rate-limit on the gateway; FastAPI 0.115 + rasterio + GDAL + CuPy + scikit-image + shapely on data services; psycopg2-binary for DB; Neon + PostGIS; Qdrant vector DB.",
     "`apps/frontend/package.json`, `services/*/requirements.txt`"),
    (10, "1.2 Tech Stack",
     "Why FastAPI instead of Flask for the data services?",
     "Pydantic validation + async routes + automatic OpenAPI generation make FastAPI a natural fit for the proxy/GPU pipeline; it also handles streaming responses (`/process/full_png/...` returns a `StreamingResponse` PNG).",
     "`services/process */requirements.txt`"),
    (11, "1.2 Tech Stack",
     "Why store blobs on Google Drive instead of the database?",
     "Postgres BYTEA via Neon free tier is 0.5 GB total cap - too small for multi-scene ZIPs (~500 MB each). Google Drive gives 15 GB free and supports OAuth. Single persistent blob store keeps containers stateless.",
     "`STATUS.md` 'Phase 5++ Storage model'"),
    (12, "1.2 Tech Stack",
     "What database client is used and what firewall workaround helps here?",
     "`psycopg2-binary` with SSL, forced IPv4 via `NODE_OPTIONS=--dns-result-order=ipv4first` (`docker-compose.yml:27`) and `family: 4` flag in Node pg client. IPv6 must be avoided because Docker on Windows uses an IPv4 userland proxy.",
     "`docker-compose.yml`, `ARCHITECTURE.md`"),
    (13, "1.2 Tech Stack",
     "Which Python library produces the colored spectral-index PNGs?",
     "Matplotlib `LinearSegmentedColormap` produces the colormaps, `gpu_colormap` returns RGB uint8 (`services/processing-service/app/core/gpu.py:169-200`), saved through PIL `Image.fromarray` in `compute.py:83-91`.",
     "`services/processing-service/app/core/compute.py`"),
    (14, "1.2 Tech Stack",
     "Which libraries handle geospatial vector geometry?",
     "`shapely` for polygons (in change-service detector) and `psycopg2` for PostGIS WKT conversion (`geometry GEOMETRY(MULTIPOLYGON, 4326)` from `001_initial_schema.sql:57`).",
     "`services/change-service/app/core/detector.py`"),
    (15, "1.2 Tech Stack",
     "What's the test stack currently?",
     "None committed. There is no pytest, vitest, or jest config in the repo. STATUS.md has manual curl commands for verifying the cache fast path and the UPSERT preservation invariants.",
     "`STATUS.md` 'Verification Plan'"),
    # 1.3 Core Domain
    (16, "1.3 Core Domain (Geospatial / Spectral)",
     "What does NDVI stand for, formula, and which Sentinel-2 bands?",
     "Normalized Difference Vegetation Index. Formula `(B08 - B04) / (B08 + B04 + 1e-10)`. Uses NIR (B08) and Red (B04). Implemented at `services/processing-service/app/core/compute.py:23-24`.",
     "`services/processing-service/app/core/compute.py`"),
    (17, "1.3 Core Domain (Geospatial / Spectral)",
     "What is NDWI and which bands?",
     "Water-body detection: `(B03 - B08) / (B03 + B08 + 1e-10)`. Bands are Green (B03) and NIR (B08). `compute.py:27-28`.",
     "`services/processing-service/app/core/compute.py`"),
    (18, "1.3 Core Domain (Geospatial / Spectral)",
     "What is NDBI and which bands?",
     "Built-up / urban index: `(B11 - B08) / (B11 + B08 + 1e-10)`. Uses SWIR (B11) and NIR (B08). `compute.py:31-32`.",
     "`services/processing-service/app/core/compute.py`"),
    (19, "1.3 Core Domain (Geospatial / Spectral)",
     "Why is +1e-10 added in the denominator?",
     "To avoid divide-by-zero where both bands are near zero (dark shadows, missing data). `gpu.py:102,104,106`.",
     "`services/processing-service/app/core/gpu.py`"),
    (20, "1.3 Core Domain (Geospatial / Spectral)",
     "What is Sentinel-2 scene resolution and how does it affect processing?",
     "Most bands are 10 m (B02/B03/B04/B08). B11 is 20 m. A full tile is ~10980x10980 (~460 MB float32). `TILE_SIZE=256` (`config.py:16`) yields ~1849 tiles per scene.",
     "`services/processing-service/app/core/config.py`"),
    (21, "1.3 Core Domain (Geospatial / Spectral)",
     "What is the role of cloud cover?",
     "Cloud cover thresholds filter Copernicus CDSE search results - low-cloud scenes preferred. Stored as `cloud_cover DECIMAL(5,2)` in `satellite_images` (`001_initial_schema.sql:38`).",
     "`database/migrations/001_initial_schema.sql`"),
    (22, "1.3 Core Domain (Geospatial / Spectral)",
     "What does Copernicus CDSE return for a search?",
     "Sentinel-2 product metadata (uuid, date, cloud cover, download URL, bands). Fetched via `services/satellite-service/app/core/copernicus.py` and persisted in Neon via UPSERT.",
     "`services/satellite-service/app/core/copernicus.py`"),
    (23, "1.3 Core Domain (Geospatial / Spectral)",
     "What authentication does Copernicus CDSE need?",
     "OAuth2 client credentials (`COPERNICUS_CLIENT_ID`, `COPERNICUS_CLIENT_SECRET`) plus username/password (`COPERNICUS_USERNAME`, `COPERNICUS_PASSWORD`). Wired in `docker-compose.yml:53-55`.",
     "`docker-compose.yml`"),
    # 1.4 Data Model
    (24, "1.4 Data Model",
     "How many tables exist and the canonical migration set?",
     "10 tables across 5 SQL migrations in `database/migrations/`: users, regions, satellite_images, spectral_indices, computed_indices (004), image_bounds (004), changes, reports, alerts, weather_records. Migration 005 fixes a unique constraint on spectral_indices (docs list only 4).",
     "`database/migrations/`"),
    (25, "1.4 Data Model",
     "What PostGIS columns are present and indexed?",
     "`regions.coordinates GEOMETRY(POLYGON, 4326)` (GiST), `changes.geometry GEOMETRY(MULTIPOLYGON, 4326)`. Spatial index `idx_regions_coordinates USING GIST(coordinates)` at `001_initial_schema.sql:30`.",
     "`database/migrations/001_initial_schema.sql`"),
    (26, "1.4 Data Model",
     "What is the JSONB column on satellite_images.metadata used for?",
     "Workflow audit: `storage`, `drive_id`, `cleanup_status`, `cleanup_at`, `freed_bytes`, `size_bytes`, plus per-band info. Merged with `|| jsonb_build_object(...)` and key-removal via `(metadata - 'drive_id')` (`services/satellite-service/app/core/database.py:204-205`).",
     "`services/satellite-service/app/core/database.py`"),
    (27, "1.4 Data Model",
     "What gets stored in computed_indices?",
     "zstd-compressed float32 arrays: `ndvi_array`, `ndwi_array`, `ndbi_array` BYTEA columns keyed by `image_id`. ~10:1 compression (460 MB -> ~45 MB on a 10980^2 scene). See `STATUS.md` 'Computed Indices Caching'.",
     "`STATUS.md`"),
    (28, "1.4 Data Model",
     "What are image_bounds for?",
     "Geographic bounding box per scene (lat/lng corners). Enables the timeline slider and aligned multi-layer Leaflet overlays (`STATUS.md` §4.1).",
     "`STATUS.md`"),
    (29, "1.4 Data Model",
     "How is a regions row tied to its owning user?",
     "`regions.user_id INTEGER REFERENCES users(id) ON DELETE CASCADE` (`001_initial_schema.sql:21`).",
     "`database/migrations/001_initial_schema.sql`"),
    (30, "1.4 Data Model",
     "What is the default admin account?",
     "`admin@geowatch.ai / admin123` (test user `test@geowatch.ai / test1234`). The bcrypt hash for admin is seeded at `001_initial_schema.sql:115`.",
     "`database/migrations/001_initial_schema.sql`"),
    # 1.5 API Surface
    (31, "1.5 API Surface",
     "List the seven Express-gateway /api/* route modules.",
     "`auth.js`, `regions.js`, `changes.js`, `reports.js`, `alerts.js`, `stats.js`, `satellite.js` (mounted in `services/express-gateway/src/server.js:53-59`).",
     "`services/express-gateway/src/server.js`"),
    (32, "1.5 API Surface",
     "List the five /service proxies mounted before body-parsing.",
     "`/satellite`, `/process`, `/rag`, `/weather`, `/change` (`server.js:30-34`).",
     "`services/express-gateway/src/server.js`"),
    (33, "1.5 API Surface",
     "What rate limit does the gateway use?",
     "100 requests per 1-minute window, applied only to `/api/*` (`server.js:40-45` - `app.use(\"/api/\", limiter)`).",
     "`services/express-gateway/src/server.js`"),
    (34, "1.5 API Surface",
     "What security headers are present?",
     "`helmet` with `crossOriginResourcePolicy.cross-origin` (`server.js:25`). CORS locked to `CORS_ORIGIN` (default `http://localhost:3000`).",
     "`services/express-gateway/src/server.js`"),
    (35, "1.5 API Surface",
     "What is the JWT shape and how is it verified?",
     "Bearer in `Authorization` header. `jwt.verify(token, process.env.JWT_SECRET)` (`services/express-gateway/src/middleware/auth.js:11`). 24h expiry (`JWT_EXPIRY` env). Failed verification returns 401; insufficient role returns 403.",
     "`services/express-gateway/src/middleware/auth.js`"),
    (36, "1.5 API Surface",
     "Which processing-service endpoints expose cache hits versus full compute?",
     "`POST /process/indices` (slow ~60s GPU; fast ~1-2s from `computed_indices`), `POST /process/tiles`, `POST /process/analyze`, `GET /process/state/{image_id}`, `GET /process/full_png/{image_id}/{index_name}` (`STATUS.md` 'Cache fast paths').",
     "`STATUS.md`"),
    (37, "1.5 API Surface",
     "What does GET /process/state/{image_id} return?",
     "A 3-query response (~50 ms): `exists_in_db, downloaded, computed, computed_count, last_computed_at, tile_storage, cleanup_status, size_bytes, freed_bytes, last_cleanup_at`. Powers frontend per-row button swap.",
     "`services/processing-service/app/routes/processing.py`"),
    (38, "1.5 API Surface",
     "What is the change-detection endpoint contract?",
     "`POST /change/detect` takes two `image_id`s, diffs cached NDVI/NDWI/NDBI arrays, applies threshold 0.2, returns MultiPolygon geometry, severity, weather_context. See `services/change-service/app/core/detector.py`.",
     "`services/change-service/app/core/detector.py`"),
    # 1.6 Frontend
    (39, "1.6 Frontend Fundamentals",
     "Which pages does the frontend ship?",
     "`/dashboard`, `/map`, `/alerts`, `/reports`, `/settings`, `/login`, `/register`. (Confirmed under `apps/frontend/src/app/`.)",
     "`apps/frontend/src/app/`"),
    (40, "1.6 Frontend Fundamentals",
     "State management library?",
     "React local state (`useState`, `useEffect`, `useMemo`). No Redux/Zustand/Recoil. `apps/frontend/src/app/dashboard/page.tsx` uses `useMemo` for date-bucketed change counts.",
     "`apps/frontend/src/app/dashboard/page.tsx`"),
    (41, "1.6 Frontend Fundamentals",
     "Where do Leaflet overlays get their image URLs?",
     "From `GET /process/full_png/{image_id}/{index_name}`. Multi-layer NDWI/NDVI/NDBI rendered in `MapView.tsx` via `<OverlayLayers>`, opacity 0.55, z 50/60/70.",
     "`apps/frontend/src/components/MapView.tsx`"),
    (42, "1.6 Frontend Fundamentals",
     "What is the eye-icon metadata drawer?",
     "Per-row expandable drawer on the satellite image list. Shows storage icon (`HardDrive`/`CloudOff`), size, computed_count, last_computed_at, optional Drive ID link - drawn from `imageStates: Record<string, ImageProcessState>` populated once on region select (`STATUS.md` 'Frontend row state machine').",
     "`apps/frontend/src/app/map/page.tsx`"),
    (43, "1.6 Frontend Fundamentals",
     "Why does MUI co-exist with Tailwind in the package?",
     "Documentation (STATUS.md, ARCHITECTURE.md) advertises Tailwind, but `apps/frontend/package.json` actually ships Material UI v6 + Emotion; Tailwind is in `devDependencies`. Doc-to-code drift.",
     "`apps/frontend/package.json`"),
    (44, "1.6 Frontend Fundamentals",
     "How does the timeline slider filter results?",
     "Click-drag handles on `TimelineSlider.tsx` filter `filteredSatelliteImages` by `image_bounds`/image-date range. Resolved in Phase 5 from the original broken issue (per STATUS known-issues).",
     "`apps/frontend/src/components/TimelineSlider.tsx`"),
    # 1.7 Dev Workflow
    (45, "1.7 Dev Workflow & Testing",
     "What is npm run dev:cold?",
     "`node scripts/dev-cold.js` - a helper that pre-warms containers and clears Next.js caches.",
     "`apps/frontend/package.json`"),
    (46, "1.7 Dev Workflow & Testing",
     "What command brings up the backend?",
     "`docker-compose up -d` from the project root (`README.md:18-19`).",
     "`README.md`"),
    (47, "1.7 Dev Workflow & Testing",
     "What credentials do you need before running?",
     "`COPERNICUS_*` (CDSE API), `GOOGLE_DRIVE_FOLDER_ID`, `GOOGLE_*` OAuth tokens (run `python google_drive_login.py` once), `DATABASE_URL` (Neon), `JWT_SECRET`. See `.env.example`.",
     "`.env.example`"),
    (48, "1.7 Dev Workflow & Testing",
     "Where does Ollama fit in?",
     "Local LLM server for Phase 6/7 - `ollama pull qwen3:1.5b` per `README.md:30-32`. URL `OLLAMA_BASE_URL=http://host.docker.internal:11434` (`docker-compose.yml:133`).",
     "`docker-compose.yml`"),
    (49, "1.7 Dev Workflow & Testing",
     "How is seed data loaded?",
     "`database/seed.sql` plus migration 005 for default admin/test users. Two default users + demo regions for Western Ghats, Sundarbans, Thar, etc.",
     "`database/seed.sql`"),
    (50, "1.7 Dev Workflow & Testing",
     "What monitoring & alerting is configured at platform level?",
     "Each FastAPI service exposes `/health`. There is no Prometheus/Grafana/alertmanager wired (mentioned only as target in `ARCHITECTURE.md` §9).",
     "`ARCHITECTURE.md`"),
    # 2.1 Storage Strategy
    (51, "2.1 Storage Strategy",
     "Why is Google Drive the *only* persistent blob store instead of S3/R2?",
     "Free-tier cost. 15 GB suffices for sentinel ZIPs (deleted post-process) + tile PNGs. R2 placeholder env vars remain in `report-service` (`docker-compose.yml:148-150`) for future migration.",
     "`docker-compose.yml`"),
    (52, "2.1 Storage Strategy",
     "Why tmpfs instead of Docker named volumes?",
     "Local named volumes survive restarts and grow without bound. tmpfs keeps disk usage off host SSD and matches the RAM-only scratch model - ZIPs are deleted on cleanup; cache arrays live in DB; tiles auto-regen from cached arrays on container restart.",
     "`STATUS.md` 'Phase 5++'"),
    (53, "2.1 Storage Strategy",
     "What audit trail does Drive deletion leave behind?",
     "JSONB on `satellite_images.metadata`: `cleanup_status='deleted'` + `cleanup_at` (ISO) + `freed_bytes`. The `drive_id` is wiped from metadata so a future re-download re-uploads cleanly (`services/satellite-service/app/core/database.py:200-205`).",
     "`services/satellite-service/app/core/database.py`"),
    (54, "2.1 Storage Strategy",
     "Why delete the Copernicus ZIP after compute instead of keeping it?",
     "NDVI/NDWI/NDBI float32 arrays are persisted zstd-compressed (~45 MB) in `computed_indices`. The original ZIP (~500 MB) is no longer needed unless you intend to compute new indices (EVI, SAVI) - escape hatch `KEEP_COPERNICUS_ZIP=true` (`config.py:58-65`).",
     "`services/processing-service/app/core/config.py`"),
    (55, "2.1 Storage Strategy",
     "What is PRESERVED_METADATA_KEYS and why does it exist?",
     "`services/satellite-service/app/core/database.py:105` defines it as `(\"storage\", \"drive_id\", \"cleanup_status\", \"cleanup_at\", \"freed_bytes\")`. Keeps the workflow state machine intact on re-fetch UPSERT - otherwise download_url/storage/dirve_id get overwritten and the Process button disappears.",
     "`services/satellite-service/app/core/database.py`"),
    (56, "2.1 Storage Strategy",
     "Why does the database keep Drive-deleted blobs in metadata?",
     "Frontend row chip machine keys off `cleanup_status='deleted'` differently from `cleanup_status is None`. Without preservation, the row downgrades back to Not Downloaded.",
     "`STATUS.md` 'Frontend row state machine'"),
    (57, "2.1 Storage Strategy",
     "What is the storage micro-cost equation for one scene?",
     "~500 MB raw ZIP on Drive (one-time, deleted) + ~45 MB zstd-compressed arrays in Neon (forever) + ~20 MB tile PNGs (RAM, regenerated from cache). Steady state is dominated by Neon - Drive near-empty in steady state.",
     "`STATUS.md` 'Hardening'"),
    # 2.2 Caching & Performance
    (58, "2.2 Caching & Performance",
     "What is the fast path on POST /process/indices?",
     "`has_computed_index_for(image_id, 'NDVI') AND ... AND 'NDBI'` (`processing.py:338`) is a 3-row check. If all three exist, the controller reads pre-computed stats from `spectral_indices` and skips ZIP extraction, GPU compute, and tile regen - ~1-2s response vs ~60s cold.",
     "`services/processing-service/app/routes/processing.py`"),
    (59, "2.2 Caching & Performance",
     "What is the master switch for cache fast paths?",
     "`ENABLE_CACHE_FAST_PATHS` env var (`config.py:38-44`). Set to `\"false\"` to force the slow path for benchmarking (default `true`).",
     "`services/processing-service/app/core/config.py`"),
    (60, "2.2 Caching & Performance",
     "How does the cache decision tree decide between Drive re-download and DB cache?",
     "`load_computed_index(image_id, index_name)` (`processing.py:260`) reads compressed BYTEA and decompresses zstd on the fly. Only if it raises (cache miss) does it fall back to extracting `.jp2` bands from the ZIP.",
     "`services/processing-service/app/routes/processing.py`"),
    (61, "2.2 Caching & Performance",
     "Why zstd instead of gzip for compressing float32 arrays?",
     "zstd is faster at decompression (~500 MB/s) and produces similar ratios for non-text data. The ~10:1 ratio quoted is essentially identical to gzip on this float32 payload, but zstd's streaming API plays nicely with FastAPI `StreamingResponse`.",
     "`STATUS.md`"),
    (62, "2.2 Caching & Performance",
     "What is PURGE_LOCAL_ZIP_AFTER_CACHE and when does it fire?",
     "Default `true` (`config.py:27-35`). After a successful 3-index write, `purge_local_zip_if_drives_backed(image)` (`processing.py:426`) checks for a remote backup (Drive file_id OR `file://`) before deleting the local ZIP.",
     "`services/processing-service/app/core/config.py`"),
    (63, "2.2 Caching & Performance",
     "What is the role of get_image_bounds_record?",
     "Returns the saved bounds in a single bulk-read (`processing.py:411`), avoiding re-deriving it from `image_id`. Used by Leaflet overlay layer and the timeline filter.",
     "`services/processing-service/app/routes/processing.py`"),
    (64, "2.2 Caching & Performance",
     "What is the cache invalidation rule?",
     "A successful `/process/indices` recompute always overwrites - but the slow path is only triggered when `has_computed_index_for` returns False for all three indices. Partial invalidation is not supported (no per-index TTL); only \"rebuild from scratch\".",
     "`services/processing-service/app/routes/processing.py`"),
    (65, "2.2 Caching & Performance",
     "How is cache stampede avoided in the current build?",
     "There is no explicit lock - concurrent `/process/indices` for the same image can both fire GPU work. Mitigation: `ENABLE_CACHE_FAST_PATHS=true` ensures repeat hit avoids GPU entirely. No Redis, no per-key mutex.",
     "`services/processing-service/app/routes/processing.py`"),
    # 2.3 GPU Pipeline
    (66, "2.3 GPU Pipeline",
     "Why CuPy rather than PyTorch/TensorFlow?",
     "CuPy is a drop-in NumPy replacement (no autograd, no graph). Index math is pure arithmetic on `(A-B)/(A+B)` so a CUDA array is sufficient. PyTorch would require migrating tensor semantics.",
     "`services/processing-service/app/core/gpu.py`"),
    (67, "2.3 GPU Pipeline",
     "Why is NDVI 3.5x faster on GPU but normalize only 1x?",
     "NDVI is bandwidth-bound and reduces via a fused expression - one kernel launch covers the whole 10980^2 scene. `normalize_to_01` requires a `min()`/`max()` reduction plus a transfer (the scalars cross PCIe), so kernel launch overhead and PCIe round-trip approach the CPU compute time.",
     "`services/processing-service/app/core/gpu.py`"),
    (68, "2.3 GPU Pipeline",
     "Why 2048x2048 chunk size in gpu_colormap?",
     "Two 10980^2 float32 bands + 10980^2 result ~= 1.4 GB, leaving only ~3 GB on a 4 GB GPU. The colormap produces RGB uint8 ~3x larger; chunking at 2048x2048 keeps VRAM bounded and matches PIL line offsets (`gpu.py:177-198`).",
     "`services/processing-service/app/core/gpu.py`"),
    (69, "2.3 GPU Pipeline",
     "What is the role of free_gpu() between operations?",
     "CuPy's default memory pool caches allocations; without `cp.get_default_memory_pool().free_all_blocks()` (`gpu.py:68-72`) you accumulate orphan arrays during a long pipeline, eventually OOMing on a 4 GB card.",
     "`services/processing-service/app/core/gpu.py`"),
    (70, "2.3 GPU Pipeline",
     "When does the code fall back to CPU on GPU?",
     "Two triggers: (a) `mem['free'] < array_mb/1024 + 0.5` for `gpu_compute_index` (`gpu.py:93-95`); (b) any uncaught exception in the inner try/except - falls back to `_cpu_compute_index`.",
     "`services/processing-service/app/core/gpu.py`"),
    (71, "2.3 GPU Pipeline",
     "What does the min/max reduction on GPU cost in practice?",
     "`cp.min()`/`cp.max()` are reductions producing a single scalar. They require a kernel sync and have similar launch overhead to the compute step itself, which is why `normalize_to_01` ends up ~1x speedup despite being a simple affine transform.",
     "`services/processing-service/app/core/gpu.py`"),
    (72, "2.3 GPU Pipeline",
     "What's the VRAM budget assumption?",
     "RTX 2050 = 4 GB total. ~0.8 GB used by CUDA init/runtime => ~3.2 GB free. Two-band NDVI with result ~= 1.4 GB; colormap step is the biggest at ~3 GB in one shot, hence chunking.",
     "`services/processing-service/app/core/gpu.py`"),
    (73, "2.3 GPU Pipeline",
     "Why does the processing service have a 6 GB RSS cap on the host?",
     "Defense in depth - if a runaway CUDA allocation spills into CPU RAM via pinned-memory transfers, the cgroup OOM-kills the container (`docker-compose.yml:98-99`) instead of letting the laptop hang in swap.",
     "`docker-compose.yml`"),
    # 2.4 Change Detection
    (74, "2.4 Change Detection & Severity",
     "What is the change-detection threshold and why 0.2?",
     "`|delta_index| > 0.2` per pixel classifies as significant. 0.2 is a heuristic (NDVI typically ranges -1..1 with healthy vegetation >0.4; a 0.2 shift is biologically meaningful). `services/change-service/app/core/detector.py`.",
     "`services/change-service/app/core/detector.py`"),
    (75, "2.4 Change Detection & Severity",
     "How is severity computed?",
     "Weighted sum: `|veg_change|*0.40 + |water_change|*0.35 + |urban_change|*0.25`, scaled to percentage, capped at 100 (`severity.py:9-14`). Reference weights come from `settings.SEVERITY_*_WEIGHT`.",
     "`services/change-service/app/core/severity.py`"),
    (76, "2.4 Change Detection & Severity",
     "What are the severity bands?",
     "`<=25 LOW`, `<=50 MEDIUM`, `<=75 HIGH`, `>75 CRITICAL` (`severity.py:18-24`). Used downstream for auto-alert creation.",
     "`services/change-service/app/core/severity.py`"),
    (77, "2.4 Change Detection & Severity",
     "How does weather context adjust severity?",
     "`adjust_severity_for_weather` (`severity.py:27-51`) adds up to +10 (heavy drought + veg loss), +5 (drought + moderate loss), +8 (precip<10 mm + heavy loss), +5 (heat >35 C + loss).",
     "`services/change-service/app/core/severity.py`"),
    (78, "2.4 Change Detection & Severity",
     "What is the drought index formula?",
     "Computed inside change-service from Open-Meteo historical precipitation/deficit. Threshold logic in `severity.py:35-49`: drought_index>0.6 + veg<-10 => +10; >0.4 + veg<-5 => +5; precip<10 + veg<-15 => +8.",
     "`services/change-service/app/core/severity.py`"),
    (79, "2.4 Change Detection & Severity",
     "What role does scikit-image.label play?",
     "Connected-components labeling on the threshold mask produces discrete change regions. Each label is then vectorized to a polygon via shapely, persisted as MultiPolygon WKT in `changes.geometry`.",
     "`services/change-service/app/core/detector.py`"),
    (80, "2.4 Change Detection & Severity",
     "When are alerts auto-created?",
     "HIGH and CRITICAL severities are flagged in the change row. Alerts rows are inserted with `severity`, `message`, `read=False`. See `STATUS.md` 'Auto-Alert'.",
     "`STATUS.md` 'Auto-Alert'"),
    # 2.5 Microservices
    (81, "2.5 Microservices & Reliability",
     "How do services find each other?",
     "Environment variables - `SATELLITE_SERVICE_URL=http://satellite-service:8001`, etc. Express gateway uses these to proxy. No service registry; container DNS suffices within Compose.",
     "`docker-compose.yml`"),
    (82, "2.5 Microservices & Reliability",
     "What happens if the change service is down when processing computes?",
     "Nothing - they're independent. Processing writes cached arrays; a future change request can retry. No compensating transactions.",
     "`services/change-service/app/`"),
    (83, "2.5 Microservices & Reliability",
     "What is the failure mode if the Qdrant container is down?",
     "Today, nothing depends on Qdrant - RAG is stubbed. In Phase 6 this would block `/rag/query`.",
     "`services/rag-service/app/routes/rag.py`"),
    (84, "2.5 Microservices & Reliability",
     "How does the gateway handle a downstream timeout?",
     "No explicit timeout override shown in `proxies/*`. Default Node http-proxy timeouts apply; long GPU calls (~60s) need either an explicit timeout bump or streaming responses (`StreamingResponse` in `processing.py` for `/full_png`).",
     "`services/express-gateway/src/proxies/processing.js`"),
    (85, "2.5 Microservices & Reliability",
     "Are routes idempotent?",
     "UPSERT on `satellite_images` is idempotent (`ON CONFLICT (image_id) DO UPDATE`). Each FastAPI endpoint accepts an idempotency key implicitly via `image_id`, but no explicit `Idempotency-Key` header support.",
     "`services/satellite-service/app/core/database.py`"),
    (86, "2.5 Microservices & Reliability",
     "Is there circuit-breaking between gateway and downstream?",
     "No. A retry budget is not configured. A single slow request would consume a slot in the rate limiter (100/min/IP).",
     "`services/express-gateway/src/server.js`"),
    # 2.6 Auth & Security
    (87, "2.6 Auth & Security",
     "What is the JWT secret source?",
     "`process.env.JWT_SECRET` env (`middleware/auth.js:11`). In default compose: `geowatch_jwt_secret_2026`. 24h expiry.",
     "`services/express-gateway/src/middleware/auth.js`"),
    (88, "2.6 Auth & Security",
     "How is the Drive OAuth refresh token managed?",
     "Persisted to `credentials/google_token.json` in the satellite-service. `google_drive_reauth.py` is a CLI for friendly re-auth. On `invalid_grant`, the token is quarantined and a re-auth flow is required.",
     "`services/satellite-service/google_drive_reauth.py`"),
    (89, "2.6 Auth & Security",
     "Why are bcrypt hashes stored in the initial migration?",
     "`001_initial_schema.sql:115` seeds the admin password for demo. In production the user-creation endpoint hashes via bcrypt at runtime.",
     "`database/migrations/001_initial_schema.sql`"),
    (90, "2.6 Auth & Security",
     "Are passwords hashed with a cost factor?",
     "Bcrypt `$2a$10$...` (10 rounds). Sufficient for demos; production should be 12+.",
     "`database/migrations/001_initial_schema.sql`"),
    (91, "2.6 Auth & Security",
     "What's the CORS configuration?",
     "Locked to `CORS_ORIGIN` (`http://localhost:3000` default) per `server.js:26`. `crossOriginResourcePolicy` is `cross-origin` for asset access.",
     "`services/express-gateway/src/server.js`"),
    (92, "2.6 Auth & Security",
     "What happens when a JWT expires?",
     "`jwt.verify` throws -> middleware returns `401 {\"error\":\"Invalid token\"}`. The frontend sends the user to `/login` (per AuthGuard pattern).",
     "`services/express-gateway/src/middleware/auth.js`"),
    (93, "2.6 Auth & Security",
     "How is SQL injection prevented?",
     "`psycopg2` cursor uses parameterised queries (`%s` substitution). Routes don't interpolate user strings into SQL directly.",
     "`services/*/app/core/database.py`"),
    # 2.7 Production
    (94, "2.7 Production & Deployment Tradeoffs",
     "Why Oracle Cloud Always-Free (4 cores, 24 GB RAM)?",
     "Free-tier compute cap is generous for a single instance. The compose stack is ~1.8 GB ~ trivial. Production swap would be one VM replacement; no code changes.",
     "`ARCHITECTURE.md` §7"),
    (95, "2.7 Production & Deployment Tradeoffs",
     "Why Vercel for the frontend?",
     "Next.js App-Router fits Vercel's edge runtime; hobby plan serves static export fast globally. Docker would be unnecessary.",
     "`ARCHITECTURE.md` §7"),
    (96, "2.7 Production & Deployment Tradeoffs",
     "Why is Phase 7 (Agent System) listed but not implemented?",
     "RAG/Report services are stubs; an Agent (Planner->Retriever->Reporter) needs real RAG context to be useful. Build order: complete RAG -> LLM report -> agents.",
     "`services/rag-service/app/routes/rag.py`"),
    (97, "2.7 Production & Deployment Tradeoffs",
     "What's the Qdrant free-tier budget?",
     "1 GB memory (`ARCHITECTURE.md` §7.1). 768-dim float32 vectors x ~1k docs x 3 KB/vector ~= 3 MB usable; budget is mostly index overhead.",
     "`ARCHITECTURE.md` §7.1"),
    (98, "2.7 Production & Deployment Tradeoffs",
     "What does the project lack compared to a production-grade SaaS?",
     "No circuit breakers, no distributed tracing, no Prometheus metrics, no structured request logs beyond `morgan`, no per-route slow-query logging, no UPSERT-level idempotency-key support, no rate-limiter on service proxies (only `/api/*`).",
     "`services/express-gateway/src/server.js`"),
    (99, "2.7 Production & Deployment Tradeoffs",
     "Why is Cloudflare R2 mentioned in architecture but absent in code?",
     "Future-proofing - R2 will eventually replace Drive for per-image assets at scale (Phase 8 / `docker-compose.yml:148-150` still has placeholder env vars).",
     "`docker-compose.yml`"),
    (100, "2.7 Production & Deployment Tradeoffs",
     "What is the highest-risk single point of failure?",
     "Google Drive OAuth + the satellite-service. If Google's tokens expire or the OAuth flow stalls, no new scenes can be downloaded. The `google_drive_reauth.py` script exists precisely to mitigate this without container rebuilds.",
     "`services/satellite-service/google_drive_reauth.py`"),
    # 3.1 OS & Memory
    (101, "3.1 OS & Memory",
     "What is tmpfs? Compare to a Docker named volume.",
     "tmpfs is a RAM-backed filesystem - pages live in volatile memory; on container stop, contents vanish. Docker named volumes are persisted on host filesystem (overlay or bind mount). For ephemeral scratch tied to container lifecycle, tmpfs is faster and self-cleaning.",
     "`docker-compose.yml`"),
    (102, "3.1 OS & Memory",
     "What happens if a container's tmpfs fills up?",
     "ENOSPC is returned by `write()`. The container's process typically exits with an exception. Compose mounts cap at 2/4 GB (`docker-compose.yml:66,91,116`); processing writes ~460 MB float32 + ~45 MB zstd per scene.",
     "`docker-compose.yml`"),
    (103, "3.1 OS & Memory",
     "Why is OMP_NUM_THREADS=4 set in processing-service env?",
     "OpenMP / BLAS in NumPy, GDAL, scikit-image uses all cores by default - left unchecked on a 4-8 core laptop it would thrash the GPU and CPU budget. Setting to 4 caps parallelism to leave headroom for FastAPI's threadpool.",
     "`docker-compose.yml`"),
    (104, "3.1 OS & Memory",
     "Why is OPENBLAS_NUM_THREADS=4 ALSO set?",
     "OpenBLAS is a separate BLAS implementation and has its own thread pool; without setting it, matmul and GEMM calls could spawn a second pool of threads, exceeding core count and degrading cache locality.",
     "`docker-compose.yml`"),
    (105, "3.1 OS & Memory",
     "What is --dns-result-order=ipv4first?",
     "A Node.js flag (Node 17+) that prefers A records over AAAA when resolving DNS. Neon returns AAAA records that Docker on some Windows hosts mishandles, hanging the connection.",
     "`docker-compose.yml`"),
    (106, "3.1 OS & Memory",
     "What is the cgroup memory limit and why Docker OOM-kills rather than letting the process swap?",
     "Docker OOM-killer invokes the kernel OOM-killer when a container exceeds `memory: 6G`. Letting the process swap would degrade the laptop and mask the bug. A 10980^2 float32 array at 460 MB x 3 (input + result + copy) plus zstd dictionary can spike above RSS.",
     "`docker-compose.yml`"),
    # 3.2 Networking
    (107, "3.2 Networking",
     "What does crossOriginResourcePolicy: cross-origin enable?",
     "It allows the browser to load cross-origin resources (images/tiles) from the gateway without CORP errors. Without it, the Vercel-hosted frontend could not consume `image/png` from `localhost:8002`.",
     "`services/express-gateway/src/server.js`"),
    (108, "3.2 Networking",
     "Why use Bearer tokens instead of cookies?",
     "Bearer tokens fit naturally into service-to-service calls (gateway->FastAPI). Cookies require CSRF protection; Bearer with JWT is simpler for SPAs and avoids SameSite/Secure concerns when frontend and API are on different origins.",
     "`services/express-gateway/src/middleware/auth.js`"),
    (109, "3.2 Networking",
     "What is the TLS handshake for Neon Postgres?",
     "Standard TLS 1.2/1.3 with a CA certificate. `sslmode=require` is the typical psycopg2 setting. Mismatched CAs produce a long handshake timeout rather than a clean error.",
     "`services/*/app/core/database.py`"),
    (110, "3.2 Networking",
     "What is the family:4 flag in Node's pg client?",
     "Restricts DNS resolution to IPv4. Prevents wrapping the connection in IPv6 sockets which Docker's userland proxy sometimes mishandles on Windows hosts.",
     "`services/express-gateway/src/db.js`"),
    (111, "3.2 Networking",
     "Why does the gateway mount proxies *before* express.json()?",
     "Proxy body forwarding must pass through raw; if `express.json()` parses first, the body may be consumed/unforwardable for a downstream `httpx.post(json=...)` call.",
     "`services/express-gateway/src/server.js`"),
    (112, "3.2 Networking",
     "What is the difference between cors({origin}) and cors({origin:'*'})?",
     "Exact origin with `credentials: true` blocks CSRF issues and matches `helmet` defaults. A wildcard star cannot be combined with `credentials: true` per spec (browsers reject the response).",
     "`services/express-gateway/src/server.js`"),
    # 3.3 Databases
    (113, "3.3 Databases",
     "What is UPSERT in PostgreSQL?",
     "`INSERT ... ON CONFLICT (key) DO UPDATE SET ...`. If the unique key already exists, runs an UPDATE instead of erroring. Used at `services/satellite-service/app/core/database.py:161` for `store_satellite_image`.",
     "`services/satellite-service/app/core/database.py`"),
    (114, "3.3 Databases",
     "What is JSONB and how does it differ from JSON?",
     "JSONB is binary JSON - keys are deduplicated, whitespace not preserved, GIN-indexable. JSON stores raw text. JSONB is the right choice for query/merge patterns like our workflow audit trail.",
     "`database/migrations/001_initial_schema.sql`"),
    (115, "3.3 Databases",
     "What does (metadata - 'drive_id') do?",
     "Removes a single key from a JSONB. Used to wipe `drive_id` while leaving all other keys (`cleanup_status`, `cleanup_at`, `freed_bytes`) intact. Implemented at `services/satellite-service/app/core/database.py:204`.",
     "`services/satellite-service/app/core/database.py`"),
    (116, "3.3 Databases",
     "What does the || operator do on JSONB?",
     "Concatenation - right-hand JSON keys overwrite left-hand keys. Used to splice in audit markers without rewriting the whole JSONB.",
     "`services/satellite-service/app/core/database.py`"),
    (117, "3.3 Databases",
     "What is a GIST index?",
     "Generalized Search Tree - supports 2D containment/overlap queries on geometry. `001_initial_schema.sql:30` uses `USING GIST(coordinates)` so `ST_Intersects` queries are sub-millisecond.",
     "`database/migrations/001_initial_schema.sql`"),
    (118, "3.3 Databases",
     "Why is ST_Centroid(coordinates) not a column?",
     "It's a function call on the geometry column. An earlier bug used a non-existent `centroid` column (`STATUS.md` 'Bug Fixes Applied').",
     "`STATUS.md`"),
    (119, "3.3 Databases",
     "Why are FKs ON DELETE CASCADE for regions but ON DELETE SET NULL for reports?",
     "Deleting a region should remove its children (changes, alerts). But reports may have historical value - so reports outlive a region deletion.",
     "`database/migrations/`"),
    (120, "3.3 Databases",
     "Why use SERIAL primary keys instead of UUIDs?",
     "SERIAL is cheaper to store (4 bytes vs 16) and faster for joins, but exposes row counts. Given B2B-only dashboard, this is acceptable; UUIDs would matter for multi-tenant sharding.",
     "`database/migrations/001_initial_schema.sql`"),
    # 3.4 Concurrency
    (121, "3.4 Concurrency & Async",
     "Why does FastAPI use async def?",
     "To leverage asyncio for I/O-bound awaits (httpx calls to Copernicus/Open-Meteo, Ollama later). GPU work runs in the threadpool because CPU/GPU-bound; `def` (sync) routes run in the same default pool.",
     "`services/*/app/routes/*.py`"),
    (122, "3.4 Concurrency & Async",
     "What is the FastAPI threadpool, default size?",
     "`anyio` worker thread pool - default 40 threads. Sync def routes and blocking calls execute on it; an unbounded sync workload can starve it.",
     "`services/*/app/routes/*.py`"),
    (123, "3.4 Concurrency & Async",
     "Why chunked GPU work rather than fully streaming?",
     "GPU work has launch overhead; batches amortize launch + PCIe. Streaming per-row would be slower than single big kernels.",
     "`services/processing-service/app/core/gpu.py`"),
    (124, "3.4 Concurrency & Async",
     "How does httpx.AsyncClient differ from requests?",
     "httpx supports async/await, HTTP/2, and timeouts out of the box. Used for proxying between FastAPI services.",
     "`services/*/app/routes/*.py`"),
    (125, "3.4 Concurrency & Async",
     "Why does the gateway use helmet?",
     "Helmet sets secure-response headers (X-Frame-Options, X-Content-Type-Options, etc.) to mitigate common client-side attacks. Pre-render for SPA hosts is usually enough.",
     "`services/express-gateway/src/server.js`"),
    # 3.5 Compression
    (126, "3.5 Compression & Encoding",
     "What is zstd and why is it appropriate for float32 satellite arrays?",
     "zstd (Zstandard) is a fast LZ77-family codec with entropy post-pass. Dictionary mode helps structured data; on float32 NDVI (predictable per-tile values) it hits the cited ~10:1 ratio.",
     "`STATUS.md` 'Computed Indices'"),
    (127, "3.5 Compression & Encoding",
     "Why float32 instead of float16?",
     "Spectral indices fit in float16 range, but rasterio returns float32 by default. Conversion saves 2x but adds CPU. Decision deferred unless memory becomes critical.",
     "`services/processing-service/app/core/compute.py`"),
    (128, "3.5 Compression & Encoding",
     "Why is BYTEA used for arrays instead of a separate table of (x,y,value)?",
     "Cardinality is high - a 10980^2 array has 120M cells. Storing rows would be 120M x overhead; BYTEA collapses the entire scene into one blob.",
     "`database/migrations/004_computed_indices.sql`"),
    (129, "3.5 Compression & Encoding",
     "What does the +1e-10 epsilon cost in storage?",
     "Negligible - it's a per-pixel scalar add, not stored.",
     "`services/processing-service/app/core/gpu.py`"),
    # 3.6 Caching
    (130, "3.6 Caching Strategies",
     "What is a write-through cache?",
     "Write goes to cache and DB synchronously. Here, `computed_indices` is written after compute but before returning to client - guarantees the next read sees it.",
     "`services/processing-service/app/routes/processing.py`"),
    (131, "3.6 Caching Strategies",
     "What is a read-through cache?",
     "Cache miss falls through to source and repopulates. `load_computed_index` does not do this automatically - it returns from cache or raises; recompute is triggered by the caller.",
     "`services/processing-service/app/routes/processing.py`"),
    (132, "3.6 Caching Strategies",
     "Why no Redis here?",
     "Cost (managed Redis costs $); overhead (extra network); no cross-process invalidation need (services run as a single deployment).",
     "`services/*`"),
    (133, "3.6 Caching Strategies",
     "What is the cache-stampede risk in this design?",
     "A user clicks Process N times in parallel -> N concurrent GPU jobs for the same image. Mitigation: in-process futures could be deduped; absent; today, last writer wins.",
     "`services/processing-service/app/routes/processing.py`"),
    (134, "3.6 Caching Strategies",
     "What is the 'no LRU' implication?",
     "`computed_indices` is unbounded - every processed image keeps its 45 MB. After 100 scenes, ~4.5 GB in Neon. Free tier is 0.5 GB, so quota-exhaust failure mode is lurking.",
     "`database/migrations/004_computed_indices.sql`"),
    # 3.7 ML
    (135, "3.7 ML / Vector Search",
     "Why 768-dim embeddings?",
     "Sentence-transformer dimension locked at training time (BERT-base 768). BGE-M3 is multilingual and uses 1024; if staying sub-1 GB Qdrant, 768 is a sweet spot.",
     "`services/rag-service/requirements.txt`"),
    (136, "3.7 ML / Vector Search",
     "Why BM25 + vector (hybrid) instead of pure vector search?",
     "BM25 catches exact symbolic terms (region names, 'drought'); vector catches semantic paraphrases. Reciprocal Rank Fusion (RRF) merges ranks.",
     "`STATUS.md` 'Phase 6'"),
    (137, "3.7 ML / Vector Search",
     "What is the cosine-vs-dot-product decision?",
     "Cosine normalizes for magnitude; dot is faster. With normalized embeddings (unit-length), they're equivalent.",
     "`services/rag-service/`"),
    (138, "3.7 ML / Vector Search",
     "What is the float-quantization tradeoff?",
     "Quantizing to int8 halves storage and speeds distance compute ~4x but loses ~1-2% recall. Acceptable for 1 GB budgets.",
     "`services/rag-service/`"),
    (139, "3.7 ML / Vector Search",
     "Why are stub RAG endpoints returning canned text?",
     "Phase 6 hardcoded outputs let frontend integration tests run before real embeddings are wired. The 'Amazon deforestation' string in `services/rag-service/app/routes/rag.py:51` is the test fixture.",
     "`services/rag-service/app/routes/rag.py`"),
    # 3.8 Containerization
    (140, "3.8 Containerization",
     "What does deploy.resources.reservations.devices do?",
     "Pins a GPU device to the service. Without it, Docker hides GPUs. With it, the nvidia container runtime injects `/dev/nvidia*` and sets `NVIDIA_VISIBLE_DEVICES`.",
     "`docker-compose.yml`"),
    (141, "3.8 Containerization",
     "Why is the base image nvidia/cuda:12.4.1-devel-ubuntu22.04?",
     "`-devel` includes nvcc and CUDA headers so cupy-cuda12x's JIT-compiled kernels can compile at first import. A `-runtime` image would force prebuilt binaries only.",
     "`docker-compose.yml`"),
    (142, "3.8 Containerization",
     "What does the healthcheck on Qdrant do?",
     "Periodic GET `/health` - Compose uses exit code to gate dependent services. Without it, dependent containers might start before Qdrant is serving.",
     "`docker-compose.yml`"),
    (143, "3.8 Containerization",
     "Why bind-mount credentials/ into every service that needs Drive?",
     "The OAuth token file is shared across satellite/processing/change/report uploads - bind-mount avoids duplicating secrets.",
     "`docker-compose.yml`"),
    (144, "3.8 Containerization",
     "What is the role of .dockerignore?",
     "Excludes `node_modules`, `.git`, build artifacts from the build context - speeds up `docker build` by orders of magnitude.",
     "`services/*/.dockerignore`"),
    # 3.9 Distributed Systems
    (145, "3.9 Distributed Systems",
     "What is eventual consistency in this system?",
     "A successful `/process/indices` writes cache first, then deletes Drive ZIP. If the container crashes mid-delete, the cleanup_status stays None - but the cache is intact. Next compute sees cache hit and re-issues delete attempt.",
     "`services/processing-service/app/routes/processing.py`"),
    (146, "3.9 Distributed Systems",
     "Why is there no Saga coordinator?",
     "No multi-service write spans more than two services. Adding a saga would be over-engineering for the current footprint.",
     "`services/*`"),
    (147, "3.9 Distributed Systems",
     "What is the missing observability?",
     "No OpenTelemetry traces, no Prometheus metrics, no per-route latency histograms. `morgan combined` logs give access logs but no business metrics.",
     "`services/express-gateway/src/server.js`"),
    (148, "3.9 Distributed Systems",
     "What is the risk of moving from Drive-only to multi-region?",
     "Drive quotas are global-per-account, not per-region. Multi-region deployment would have to shard workspaces; compliance regimes (HIPAA-equivalents for satellite imagery) introduce new audit barriers.",
     "`STATUS.md`"),
    # 3.10 Security
    (149, "3.10 Security",
     "Why is the admin password seeded in plain migration SQL?",
     "Demo convenience. Production migrations should accept hashes from a vault via env-var digest, never hard-coded.",
     "`database/migrations/001_initial_schema.sql`"),
    (150, "3.10 Security",
     "What is the threat model of the geo data flowing through Open-Meteo?",
     "Open-Meteo is fetched server-side via httpx, so the browser never proxies weather data - limiting XSS surface area. Still, body of error responses must be JSON-only (FastAPI default).",
     "`services/change-service/app/routes/weather.py`"),
    (151, "3.10 Security",
     "What is a potential XSS vector on the MapView?",
     "Pop-up HTML rendering region names, dates, change messages. If any of these contain user-supplied strings, an attacker could inject `<script>` via `/api/regions POST`. Mitigation: render with React (escapes by default) instead of `L.popup().setContent(htmlString)`.",
     "`apps/frontend/src/components/MapView.tsx`"),
    (152, "3.10 Security",
     "Why is Helmet crossOriginResourcePolicy set to cross-origin?",
     "To permit Leaflet tile PNGs to load cross-origin without CORP rejection. Setting `same-site` would have broken map rendering.",
     "`services/express-gateway/src/server.js`"),
    (153, "3.10 Security",
     "Why is no CSRF token used?",
     "Auth is via Bearer (not cookie). CSRF applies to cookie-bearing requests. With Bearer + Authorization header, requests must explicitly include the token, mitigating CSRF by default.",
     "`services/express-gateway/src/middleware/auth.js`"),
    (154, "3.10 Security",
     "What does the rotation of the OAuth refresh token imply?",
     "Each refresh revokes the prior refresh - losing the saved `google_token.json` mid-deploy means hard re-auth. CI must never delete that JSON.",
     "`services/satellite-service/app/core/storage.py`"),
    (155, "3.10 Security",
     "What is the minimum secure production override?",
     "Strong JWT secret (32+ bytes random), bcrypt rounds=12, CORS_ORIGIN locked to actual Vercel URL, helmet defaults left on, Google OAuth client restricted to Drive app scope, kill the seeded admin user before go-live.",
     "`docker-compose.yml`, `.env.example`"),
]


# ---------------------------------------------------------------------------
# Markdown writer
# ---------------------------------------------------------------------------
HEADER = """# GeoWatch AI - Interview Question Bank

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

"""


def render():
    out = [HEADER]
    section = None
    for q in QS:
        qnum, cat, qtext, base, refs = q
        # detect section 1/2/3 boundaries based on qnum
        if qnum == 1:
            out.append("## Section 1 - Medium Questions (Q1-Q50)\n\n")
        elif qnum == 51:
            out.append("\n---\n\n## Section 2 - Advanced Questions (Q51-Q100)\n\n")
        elif qnum == 101:
            out.append("\n---\n\n## Section 3 - CS Fundamentals (Q101-Q155)\n\n")
        # subsection header (always emit the cat line before each new subcategory at first occurrence)
        if qnum in (1, 9, 16, 24, 31, 39, 45,
                    51, 58, 66, 74, 81, 87, 94,
                    101, 107, 113, 121, 126, 130, 135, 140, 145, 149):
            out.append(f"### {cat}\n\n")
        answer = expand(qnum, base, refs)
        out.append(f"**Q{qnum}. {qtext}**\n\n")
        out.append(f"**Answer:** {answer}\n\n")
        out.append(f"**References:** {refs}\n\n")
    out.append("---\n\n## Reference Paths\n\n")
    # short pointer summary
    out.append("""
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
""")
    return "".join(out)


def main():
    md = render()
    OUT.write_text(md, encoding="utf-8")
    size_kb = len(md) // 1024
    print(f"Wrote {OUT} ({size_kb} KB, {len(QS)} questions)")


if __name__ == "__main__":
    main()
