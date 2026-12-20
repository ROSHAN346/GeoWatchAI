# ARCHITECTURE.md

# GeoWatch AI - System Architecture

Version: 1.3
Last Updated: 2026-07-17 (Phase 5++ Drive-only / RAM-only + Phase 6 prep)

---

## 1. Architecture Overview

GeoWatch AI follows a **distributed microservices architecture** deployed across two environments:

1. **Oracle Cloud Always-Free Tier** - Backend services and databases
2. **User's Laptop** - AI inference (Ollama) and development
3. **Vercel** - Frontend hosting
4. **Cloud Storage** - Google Drive + Cloudflare R2

---

## 2. System Context Diagram

```text
┌─────────────────────────────────────────────────────────────────┐
│                     EXTERNAL SYSTEMS                             │
├─────────────────────────────────────────────────────────────────┤
│  Copernicus Hub            Open-Meteo API   Google Drive API    │
│  (Sentinel-2 download)     (Weather-Free)   (15 GB free tier)   │
└──────────┬──────────────────────┬──────────────────┬─────────────┘
           │                      │                  │
           ↓                      ↓                  ↓
┌─────────────────────────────────────────────────────────────────┐
│                      GEOWATCH AI SYSTEM                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────────┐    │
│  │  Frontend   │  │   Gateway   │  │  FastAPI Services    │    │
│  │  (Next.js)  │─→│  (Express)  │─→│  5 microservices     │    │
│  │  localhost  │  │  Port 3001  │  │  GPU on satellite    │    │
│  │  :3000      │  │  JWT auth   │  │  +processing         │    │
│  └─────────────┘  └─────────────┘  └──────────┬───────────────┘    │
│                                               │                   │
│                       ┌───────────────────────┤                   │
│                       │                       │                   │
│                       ↓                       ↓                   │
│       ┌──────────────────────┐  ┌──────────────────────────┐      │
│       │  tmpfs RAM ONLY       │  │  Neon PostgreSQL         │      │
│       │  /tmp  →  2 GB  sat   │  │  + PostGIS               │      │
│       │  /tmp  →  4 GB  proc  │  │  users, regions,         │      │
│       │  /tmp  →  2 GB  chg   │  │  satellite_images,       │      │
│       │  (no named volumes)   │  │  spectral_indices,       │      │
│       └──────────────────────┘  │  computed_indices,       │      │
│                                  │  image_bounds,           │      │
│                                  │  changes, alerts,        │      │
│                                  │  reports, weather,       │      │
│                                  │  + JSONB audit trail     │      │
│                                  │     (cleanup_status,     │      │
│                                  │      freed_bytes, …)     │      │
│                                  └──────────────────────────┘      │
│                                                │                   │
│                                                ↓                   │
│                          ┌──────────────────────────────────┐      │
│                          │  Google Drive  (15 GB, ONLY)     │      │
│                          │  GOOGLE_DRIVE_FOLDER_ID          │      │
│                          │  • Sentinel-2 ZIPs (post-delete) │      │
│                          │  • Tile overview PNGs            │      │
│                          └──────────────────────────────────┘      │
│                                                                 │
│            Note: NO Cloudflare R2, NO local persistent volume. │
│            Phase 7/8 will add Ollama (Phase 7) for RAG context. │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Component Architecture

### 3.1 Frontend (Next.js 15)

```
┌─────────────────────────────────────────────────────┐
│                    NEXT.JS APP                       │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐             │
│  │  Pages  │  │Components│  │  Lib    │             │
│  ├─────────┤  ├─────────┤  ├─────────┤             │
│  │Dashboard│  │Sidebar  │  │Utils    │             │
│  │Map      │  │Navbar   │  │Types    │             │
│  │Reports  │  │StatCard │  │API      │             │
│  │Alerts   │  │AlertCard│  │         │             │
│  │Settings │  │Charts   │  │         │             │
│  │         │  │MapView  │  │         │             │
│  └─────────┘  └─────────┘  └─────────┘             │
│                                                     │
└─────────────────────────────────────────────────────┘
```

**Technology Stack:**
- Framework: Next.js 15 (App Router)
- Styling: Tailwind CSS
- State: React hooks (useState, useEffect)
- Data Fetching: fetch API
- Maps: React-Leaflet
- Charts: Recharts

---

### 3.2 API Gateway (Express.js)

```
┌─────────────────────────────────────────────────────┐
│                 EXPRESS GATEWAY                      │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │              Middleware Stack                 │   │
│  ├─────────────────────────────────────────────┤   │
│  │  CORS → Rate Limiter → Auth → Logger        │   │
│  └─────────────────────────────────────────────┘   │
│                        │                            │
│                        ↓                            │
│  ┌─────────────────────────────────────────────┐   │
│  │              Route Handlers                  │   │
│  ├─────────────────────────────────────────────┤   │
│  │  /api/auth/*     → Auth Service             │   │
│  │  /api/regions/*  → Region Service           │   │
│  │  /api/changes/*  → Change Service           │   │
│  │  /api/reports/*  → Report Service           │   │
│  │  /api/alerts/*   → Alert Service            │   │
│  │  /api/stats/*    → Stats Service            │   │
│  └─────────────────────────────────────────────┘   │
│                        │                            │
│                        ↓                            │
│  ┌─────────────────────────────────────────────┐   │
│  │           Service Proxy Layer                │   │
│  ├─────────────────────────────────────────────┤   │
│  │  Satellite Service  → localhost:8001         │   │
│  │  Processing Service → localhost:8002         │   │
│  │  Change Service     → localhost:8003         │   │
│  │  RAG Service        → localhost:8004         │   │
│  │  Report Service     → localhost:8005         │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
└─────────────────────────────────────────────────────┘
```

**Responsibilities:**
- Request routing
- Authentication/Authorization
- Rate limiting
- CORS handling
- Request/Response logging
- Service discovery

---

### 3.3 FastAPI Services

```
┌─────────────────────────────────────────────────────────────┐
│                    FASTAPI SERVICES                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  │
│  │   Satellite   │  │  Processing   │  │    Change     │  │
│  │   Service     │  │   Service     │  │   Detection   │  │
│  │   (8001)      │  │   (8002)      │  │   (8003)      │  │
│  ├───────────────┤  ├───────────────┤  ├───────────────┤  │
│  │ - Fetch sat   │  │ - Unzip cache │  │ - Compare     │  │
│  │ - Upload Drive│  │ - Normalize   │  │ - Classify    │  │
│  │ - Delete ZIP  │  │ - Generate    │  │ - Vectorize   │  │
│  │   after use   │  │   indices     │  │ - Weather API │  │
│  │ - JSONB audit │  │ - Cache arrays│  │ - Cache-first │  │
│  │   :cleanup_*  │  │   zstd-compr  │  │   loading     │  │
│  │ - Drive reauth│  │ - Tile regen  │  │               │  │
│  └───────────────┘  │   from cache  │  └───────────────┘  │
│                      │ - Full PNG    │                      │
│                      │   streaming   │                      │
│                      └───────────────┘                      │
│                                                             │
│  ┌───────────────┐  ┌───────────────┐                      │
│  │     RAG       │  │    Report     │                      │
│  │   Service     │  │   Service     │                      │
│  │   (8004)      │  │   (8005)      │                      │
│  ├───────────────┤  ├───────────────┤                      │
│  │ - Embed docs  │  │ - Generate    │                      │
│  │ - Vector      │  │   reports     │                      │
│  │   search      │  │ - Store in    │                      │
│  │ - Rerank      │  │   Drive       │                      │
│  └───────────────┘  └───────────────┘                      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**Common FastAPI Structure:**

```python
# Each service follows this pattern:
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Service Name")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

@app.post("/process")
async def process(request: ProcessRequest):
    # Business logic
    return ProcessResponse(...)
```

---

### 3.4 Database Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    DATABASE LAYER                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Neon PostgreSQL (Serverless)              │   │
│  │              Managed cloud database                   │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │                                                     │   │
│  │  users ──┬── regions ──┬── satellite_images         │   │
│  │          │             ├── changes ── reports        │   │
│  │          │             ├── alerts                    │   │
│  │          │             ├── weather_records           │   │
│  │          │             ├── computed_indices          │   │
│  │          │             │   (zstd-compressed float32  │   │
│  │          │             │    arrays in BYTEA)         │   │
│  │          │             └── image_bounds              │   │
│  │          │                 (geographic bounds per    │   │
│  │          │                  satellite image)         │   │
│  │                                                     │   │
│  │  Spatial Indexes:                                   │   │
│  │  - regions.coordinates (GiST)                       │   │
│  │  - satellite_images.region_id                       │   │
│  │  - changes.region_id                                │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Qdrant (Vector DB)                      │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │                                                     │   │
│  │  Collections:                                       │   │
│  │  - environment_docs (768-dim vectors)               │   │
│  │  - historical_reports (768-dim vectors)             │   │
│  │  - weather_records (768-dim vectors)                │   │
│  │  - government_guidelines (768-dim vectors)          │   │
│  │                                                     │   │
│  │  Metadata: location, date, event_type, severity     │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**Neon PostgreSQL Database:**
- **Provider:** Neon (Serverless PostgreSQL)
- **Connection:** SSL required, IPv4 via `family: 4` flag
- **Location:** AWS us-east-1
- **Schema:** 10 tables total (8 original + 2 new computed index tables)

**Workflow markers (JSONB on `satellite_images.metadata`):**
- `storage: "google_drive"` — Drive upload succeeded
- `drive_id: "<file-id>"` — currently alive in Drive (cleared on cleanup)
- `cleanup_status: "deleted"` — Drive ZIP gone, freed_bytes stamped
- `cleanup_at: "<iso>"` — when the cleanup ran
- `freed_bytes: <int>` — quota reclaimed
- `size_bytes: <int>` — captured from Copernicus payload
- These markers survive re-fetch UPSERT (`store_satellite_image` SELECT-then-UPDATE), so the **Process** button doesn't disappear when the user re-fetches the same image.

**Computed Indices Caching:**
- `computed_indices` table stores zstd-compressed float32 arrays in BYTEA columns
- Processing service saves NDVI/NDWI/NDBI arrays after GPU computation
- Change service loads cached arrays from DB (fast path) before falling back to ZIP extraction
- Processing service also serves `/process/full_png/{image_id}/{index_name}` straight from cached array (no Drive round-trip, no extra storage)
- ZIP files can be deleted after computation — only compressed arrays needed for future analysis
- ~10:1 compression ratio on float32 geospatial data (10980×10980 array ≈ 460MB raw → ~45MB compressed)

---

### 3.5 AI/ML Pipeline

```
┌─────────────────────────────────────────────────────────────┐
│                    AI/ML PIPELINE                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Embedding Pipeline                      │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Document → BGE-M3 → Vector → Qdrant               │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Retrieval Pipeline                      │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Query → BM25 + Vector Search → Merge → Reranker   │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Generation Pipeline                     │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Context + Query → Qwen3 1.5B → Report              │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Agent Pipeline                          │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Change Event → Planner → Retriever → Reporter      │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Data Flow Architecture

### 4.1 Satellite Image Processing Flow (Drive-only / RAM-only / Cache-first)

```
┌─────────────┐      ┌──────────────────┐      ┌──────────────────┐
│  Copernicus │      │  /tmp (tmpfs RAM │      │  FastAPI         │
│     API     │─────→│  2 GB scratch)   │─────→│  satellite-svc   │
└─────────────┘      └──────────────────┘      └────────┬─────────┘
                                                          │
                                              ┌───────────┴──────────┐
                                              │                      │
                                              ↓                      ↓
                                    ┌────────────────────┐   ┌──────────────────┐
                                    │  Google Drive      │   │  Neon DB         │
                                    │  (15 GB ONLY       │   │  satellite_imgs  │
                                    │   persistent store)│   │  (BEFORE cleanup)│
                                    │  ZIP uploaded,     │   │  metadata:       │
                                    │  then POST-process │   │   storage,       │
                                    │  DELETE'd to free  │   │   drive_id,      │
                                    │  quota             │   │   download_url   │
                                    └─────────┬──────────┘   └──────────────────┘
                                              │ cleanup_status='deleted'
                                              │ + freed_bytes stamped
                                              ↓
                                    ┌────────────────────┐
                                    │  Neon DB           │
                                    │  metadata:         │
                                    │   cleanup_status,  │
                                    │   freed_bytes,     │
                                    │   cleanup_at       │
                                    └────────────────────┘
                                                          (later)
                                              ┌───────────────────────────┐
                                              │  GET /process/indices     │
                                              │  ↓                        │
                                              │  cache hit (~1-2 s):      │
                                              │  skip GPU/Copernicus/Drive│
                                              │  return cached arrays     │
                                              └───────────────────────────┘
                                                          │
                                                          ↓
                                              ┌───────────────────────────┐
                                              │  GET /process/full_png/   │
                                              │  {image_id}/{index_name}  │
                                              │  → PIL colormap →         │
                                              │  StreamingResponse PNG    │
                                              └───────────────────────────┘
```

**Cache fast-path rule** (gated by `ENABLE_CACHE_FAST_PATHS=true`, default):

```
Repeat call to /process/indices:
   ├─ has_computed_index(image_id, "NDVI") AND … AND "NDBI"?
   │     YES → load spectral_indices rows (no Drive, no GPU) → 1-2 s
   │     NO  → extract bands → GPU compute → store in computed_indices → colormap → 60-65 s
   └─ always: stamp computed_at, freed_bytes if Drive delete follows
```

**Garbage collection trail** (only after a successful compute):

```
_process_index loop completes for NDVI/NDWI/NDBI
    ↓ (gated by DELETE_COPERNICUS_ZIP_AFTER_PROCESS=true AND NOT KEEP_COPERNICUS_ZIP)
_cleanup_copernicus_zip(image)
    ↓ DriveUploader.delete_file(metadata.drive_id) → {deleted, already_gone}
mark_zip_cleaned_up(image_id, freed_bytes):
    UPDATE satellite_images
      SET metadata = (metadata - 'drive_id')
                    || jsonb_build_object('cleanup_status','deleted',
                                         'cleanup_at',$iso,
                                         'freed_bytes',$int)
    WHERE image_id = …
    ↓ (next re-fetch UPSERT preserves these markers)
```

**Computed Indices Caching Flow (now serving multi-layer view):**
```
Processing Service                          Change Service          Frontend
      │                                            │                     │
      ├─ Extract bands from ZIP                    │                     │
      ├─ Compute NDVI/NDWI/NDBI (GPU)             │                     │
      ├─ Store compressed arrays → Neon DB         │                     │
      │  (computed_indices table)                  │                     │
      ├─ Generate tile PNGs (256²) → tile PNGs     │                     │
      │  → RAM-only static mount /tiles             │                     │
      │                              ┌────────────┤                     │
      │                              │            │                     │
      │                         Check DB    Load ZIP bands              │
      │                         (fast path)  (slow path)                │
      │                              │            │                     │
      │                              ↓            ↓                     │
      │                         Decompress    Compute from              │
      │                         zstd arrays   raw .jp2 files            │
      │                              │            │                     │
      │                              └────────────┤                     │
      │                                            │                     │
      │                         Compare & detect changes               │
      │                                            │                     │
      └────────────────────────────────────────────┘                     │
                                                                         │
Frontend hits GET /process/state/{image_id} ─── (3 SQL queries, 50 ms) ──▶│
Frontend renders: View · Process · Download + workflow chips              │
Frontend hits GET /process/full_png/{image_id}/{NDVI|NDWI|NDBI} ────────▶│
                                                                         │
       Leaflet ImageOverlay × 3 (NDWI z50 → NDVI z60 → NDBI z70),       │
       each 0.55 opacity, independently togglable in sidebar             │
```

### 4.2 Weather Data Flow (Open-Meteo)

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Open-Meteo  │     │   Change     │     │  PostgreSQL  │
│     API      │────→│   Service    │────→│  (weather_   │
│  (Free)      │     │   (8003)     │     │   records)   │
└──────────────┘     └──────┬───────┘     └──────────────┘
                            │
                            ↓
                     ┌──────────────┐
                     │   Change     │
                     │  Detection   │
                     │  (Weather-   │
                     │   Aware)     │
                     └──────────────┘
```

### 4.3 Report Generation Flow

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Change     │     │     RAG      │     │    LLM       │
│   Detected   │────→│   Service    │────→│  (Qwen3)     │
│   + Weather  │     │              │     │              │
└──────────────┘     └──────┬───────┘     └──────┬───────┘
                            │                     │
                            ↓                     ↓
                     ┌──────────────┐       ┌──────────────┐
                     │   Qdrant     │       │  Report      │
                     │  (Search)    │       │  Generation  │
                     └──────────────┘       └──────┬───────┘
                                                    │
                         ┌──────────────────────────┼──────────────────────────┐
                         │                          │                          │
                         ↓                          ↓                          ↓
                  ┌──────────────┐          ┌──────────────┐          ┌──────────────┐
                  │ Cloudflare   │          │  PostgreSQL  │          │   Telegram   │
                  │ R2 (Report)  │          │  (Metadata)  │          │   (Alert)    │
                  └──────────────┘          └──────────────┘          └──────────────┘
```

### 4.3 User Request Flow

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Browser    │     │   Vercel     │     │   Express    │
│  (Frontend)  │────→│  (CDN)       │────→│  Gateway     │
└──────────────┘     └──────────────┘     └──────┬───────┘
                                                  │
                          ┌───────────────────────┼───────────────────────┐
                          │                       │                       │
                          ↓                       ↓                       ↓
                   ┌──────────────┐       ┌──────────────┐       ┌──────────────┐
                   │   Oracle     │       │   Qdrant     │       │   Ollama     │
                   │   Cloud      │       │   Cloud      │       │   (Local)    │
                   └──────────────┘       └──────────────┘       └──────────────┘
```

---

## 5. Service Communication

### 5.1 API Endpoints

#### Express Gateway → Frontend

| Method | Endpoint | Service | Description |
|--------|----------|---------|-------------|
| POST | /api/auth/login | Auth | User login |
| POST | /api/auth/register | Auth | User registration |
| GET | /api/regions | Region | List regions |
| POST | /api/regions | Region | Create region |
| GET | /api/changes | Change | List changes |
| GET | /api/reports | Report | List reports |
| POST | /api/reports/generate | Report | Generate report |
| GET | /api/alerts | Alert | List alerts |
| PUT | /api/alerts/:id/read | Alert | Mark as read |
| GET | /api/stats | Stats | Dashboard stats |
| GET | /api/weather/:region_id | Weather | Get weather data |
| POST | /api/weather/fetch | Weather | Fetch from Open-Meteo |

#### Express Gateway → FastAPI Services

| Method | Endpoint | Service | Description |
|--------|----------|---------|-------------|
| POST | /satellite/fetch                 | Satellite | Fetch satellite data (UPSERT preserves workflow state) |
| POST | /satellite/download/:id          | Satellite | Download ZIP + upload to Drive |
| POST | /satellite/cleanup/:id           | Satellite | Delete Drive ZIP + write cleanup_status audit |
| POST | /satellite/drive/reauth/start    | Satellite | Begin OAuth reauth flow (returns auth url) |
| POST | /satellite/drive/reauth/complete | Satellite | Finalize Drive OAuth with consent code |
| GET  | /satellite/metadata/:id          | Satellite | Read satellite_images row + metadata JSONB |
| GET  | /satellite/list/:region_id       | Satellite | List all images for a region (ascending by date) |
| POST | /process/indices                 | Processing | Compute NDVI/NDWI/NDBI from ZIP (cache fast path) |
| POST | /process/tiles                   | Processing | Generate tiles (cache fast path) |
| GET  | /process/state/{image_id}        | Processing | Fast workflow-state lookup (DB only, no Drive/GPU) |
| GET  | /process/full_png/{image_id}/{index_name} | Processing | Stream full-res colormap PNG from cached array |
| POST | /process/analyze                 | Processing | Analyze image metadata + bounds |
| POST | /change/detect                   | Change     | Detect changes between two images |
| GET  | /change/history                  | Change     | Get change history for a region |
| GET  | /change/statistics               | Change     | Get aggregated change statistics |
| GET  | /weather/:region_id              | Change     | Get cached Open-Meteo weather data |
| GET  | /weather/:region_id/current      | Change     | Get current weather from Open-Meteo |
| POST | /weather/fetch                   | Change     | Fetch historical weather from Open-Meteo |
| POST | /rag/query                       | RAG        | Query RAG system |
| POST | /rag/embed                       | RAG        | Embed a document |
| POST | /report/generate                 | Report     | Generate report |

### 5.2 Service Discovery

Services communicate via HTTP on localhost:

```yaml
# docker-compose.yml
services:
  express-gateway:
    ports: ["3001:3001"]
    
  satellite-service:
    ports: ["8001:8001"]
    
  processing-service:
    ports: ["8002:8002"]
    
  change-service:
    ports: ["8003:8003"]
    
  rag-service:
    ports: ["8004:8004"]
    
  report-service:
    ports: ["8005:8005"]
```

---

## 6. Security Architecture

### 6.1 Authentication Flow

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Frontend   │     │   Express    │     │  PostgreSQL  │
│              │────→│   Gateway    │────→│   (Users)    │
└──────────────┘     └──────┬───────┘     └──────────────┘
                             │
                             ↓
                      ┌──────────────┐
                      │  JWT Token   │
                      │  Generated   │
                      └──────────────┘
```

### 6.2 Security Measures

| Layer | Measure |
|-------|---------|
| Transport | HTTPS (Vercel/Oracle) |
| Authentication | JWT (24h expiry) |
| Authorization | RBAC (Admin/User) |
| API | Rate limiting, CORS |
| Input | Zod validation |
| Storage | Encrypted secrets |
| Database | Parameterized queries |

---

## 7. Deployment Architecture

### 7.1 Production Deployment

```
┌─────────────────────────────────────────────────────────────┐
│                    PRODUCTION ENVIRONMENT                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Oracle Cloud Always-Free                │   │
│  │              (4 cores, 24GB RAM)                     │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Docker Compose                                     │   │
│  │  ├── express-gateway (200MB)                        │   │
│  │  ├── satellite-service (300MB)                      │   │
│  │  ├── processing-service (500MB)                     │   │
│  │  ├── change-service (300MB)                         │   │
│  │  ├── rag-service (300MB)                            │   │
│  │  └── report-service (200MB)                         │   │
│  │  Total: ~1.8GB                                      │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Neon PostgreSQL (Serverless)             │   │
│  │              Managed cloud database                   │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  - 10 tables (users, regions, satellite_images,     │   │
│  │    spectral_indices, computed_indices, image_bounds, │   │
│  │    changes, reports, alerts, weather_records)        │   │
│  │  - SSL + IPv4 connection                            │   │
│  │  - Free tier (0.5GB storage)                        │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Vercel (Frontend)                       │   │
│  │              Hobby Plan (Free)                       │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  - Next.js static export                            │   │
│  │  - Global CDN                                       │   │
│  │  - Automatic HTTPS                                  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Qdrant Cloud (Free Tier)                │   │
│  │              1GB memory                              │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  - Vector database                                  │   │
│  │  - Managed service                                  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 Development Environment

```
┌─────────────────────────────────────────────────────────────┐
│                    DEVELOPMENT ENVIRONMENT                   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Your Laptop                             │   │
│  │              (16GB RAM, 4GB VRAM)                    │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Docker Desktop                                      │   │
│  │  ├── All services (same as production)              │   │
│  │  │   (no local PostgreSQL — uses Neon cloud)        │   │
│  │  │                                                   │   │
│  │  Ollama (Local)                                      │   │
│  │  └── Qwen3 1.5B (2GB VRAM)                         │   │
│  │                                                     │   │
│  │  Node.js                                            │   │
│  │  └── Next.js dev server (localhost:3000)            │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 8. Infrastructure as Code

### 8.1 Docker Compose

```yaml
version: '3.8'

services:
  express-gateway:
    build: ./services/express-gateway
    ports:
      - "3001:3001"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - SATELLITE_SERVICE_URL=http://satellite-service:8001
      - PROCESSING_SERVICE_URL=http://processing-service:8002
      - CHANGE_SERVICE_URL=http://change-service:8003
      - RAG_SERVICE_URL=http://rag-service:8004
      - REPORT_SERVICE_URL=http://report-service:8005

  satellite-service:
    build: ./services/satellite-service
    ports:
      - "8001:8001"
    tmpfs:
      - /tmp:size=2g,uid=1000,gid=1000
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - COPERNICUS_CLIENT_ID=${COPERNICUS_CLIENT_ID}
      - COPERNICUS_CLIENT_SECRET=${COPERNICUS_CLIENT_SECRET}
      - GOOGLE_DRIVE_FOLDER_ID=${GOOGLE_DRIVE_FOLDER_ID}
      - DRIVE_STORAGE_MODE=oauth
      - LOCAL_STORAGE_PATH=/tmp/geowatch_scratch
      - DELETE_COPERNICUS_ZIP_AFTER_PROCESS=true
      - KEEP_COPERNICUS_ZIP=false

  processing-service:
    build: ./services/processing-service
    ports:
      - "8002:8002"
    tmpfs:
      - /tmp:size=4g,uid=1000,gid=1000
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - LOCAL_STORAGE_PATH=/tmp/geowatch_scratch
      - TILE_OUTPUT_PATH=/tmp/geowatch_tiles
      - ENABLE_CACHE_FAST_PATHS=true
      - PURGE_LOCAL_ZIP_AFTER_CACHE=true
      - DELETE_COPERNICUS_ZIP_AFTER_PROCESS=true
      - KEEP_COPERNICUS_ZIP=false
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: 1
              capabilities: [gpu]

  change-service:
    build: ./services/change-service
    ports:
      - "8003:8003"
    tmpfs:
      - /tmp:size=2g,uid=1000,gid=1000
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - LOCAL_STORAGE_PATH=/tmp/geowatch_scratch

  rag-service:
    build: ./services/rag-service
    ports:
      - "8004:8004"
    environment:
      - QDRANT_URL=http://qdrant:6333
      - OLLAMA_BASE_URL=http://host.docker.internal:11434

  report-service:
    build: ./services/report-service
    ports:
      - "8005:8005"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - GOOGLE_DRIVE_FOLDER_ID=${GOOGLE_DRIVE_FOLDER_ID}

  qdrant:
    image: qdrant/qdrant:latest
    ports:
      - "6333:6333"
    volumes:
      - qdrant_data:/qdrant/storage

# Note: No satellite_storage named volume in Phase 5++ — everything lives
# in tmpfs while running the containers, only Neon PG + Google Drive
# persist between restarts.

volumes:
  qdrant_data:
```

---

## 9. Monitoring & Observability

### 9.1 Health Checks

Each service exposes:

```yaml
GET /health
Response: { "status": "healthy", "uptime": 12345 }
```

### 9.2 Metrics to Monitor

| Metric | Target | Alert |
|--------|--------|-------|
| API Response Time | <500ms | >1s |
| Dashboard Load | <2s | >3s |
| RAG Query | <5s | >10s |
| Report Generation | <30s | >60s |
| Error Rate | <1% | >5% |
| CPU Usage | <70% | >90% |
| Memory Usage | <80% | >95% |

### 9.3 Logging

```json
{
  "timestamp": "2026-06-20T10:30:00Z",
  "level": "info",
  "service": "rag-service",
  "message": "Query processed",
  "metadata": {
    "query_id": "abc123",
    "duration_ms": 2345,
    "results_count": 15
  }
}
```

---

## 10. Scalability Considerations

### 10.1 Current Limits

| Component | Limit | Mitigation |
|-----------|-------|------------|
| Oracle Cloud | 4 cores, 24GB | Optimize services |
| Qdrant Cloud | 1GB | Prune old vectors |
| Google Drive | 15GB | **Process & discard raw** — every ZIP is deleted after compute; tile PNGs cached for 256² overviews only |
| Ollama | 4GB VRAM | Use 1.5B model |
| tmpfs scratch | 2 GB / 4 GB / 2 GB | Auto-purged on container exit; only Drive ZIP + DB row survive |

### 10.2 Future Scaling Path

```
Phase 1: Current (Drive + Neon + tmpfs)
    ↓
Phase 2: Add Redis (cache fast paths become sub-100 ms)
    ↓
Phase 3: Upgrade storage quota (Drive → Cloudflare R2 reports in Phase 6)
    ↓
Phase 4: Add worker nodes (multi-region processing)
    ↓
Phase 5: Multi-region deployment
```

---

## 11. Disaster Recovery

### 11.1 Backup Strategy

| Data | Backup Location | Frequency |
|------|----------------|-----------|
| PostgreSQL | Neon auto-backups | Continuous |
| Qdrant | Export to R2 | Weekly |
| Google Drive | Built-in versioning | Continuous |
| Code | GitHub | Every commit |

### 11.2 Recovery Procedures

| Scenario | Recovery Time | Procedure |
|----------|--------------|-----------|
| Service crash | <1 min | Docker auto-restart |
| Database corruption | <30 min | Restore from snapshot |
| Full system failure | <2 hours | Rebuild from code + backups |

---

## 12. Conclusion

This architecture provides a robust, scalable, and **100% free** foundation for GeoWatch AI. The distributed design allows independent scaling of components while keeping costs at zero through strategic use of free tiers and local inference.