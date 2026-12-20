# GeoWatch AI

AI-Powered Geospatial Monitoring & Advanced RAG Intelligence Platform

> Last updated: 2026-07-17 — Drive-only storage, RAM scratch dirs, cache fast paths, multi-layer map, in-DB image detail panel.

## Quick Start

### Prerequisites

- Docker Desktop
- Node.js 20+
- Ollama (for local LLM)

### Development

1. Start backend services:
```bash
docker-compose up -d
```

2. Start frontend:
```bash
cd apps/frontend
npm install
npm run dev
```

3. Start Ollama (for AI features):
```bash
ollama pull qwen3:1.5b
```

### Access

- Frontend:        http://localhost:3000
- API Gateway:     http://localhost:3001
- Satellite:       http://localhost:8001
- Processing:      http://localhost:8002
- Change:          http://localhost:8003
- RAG:             http://localhost:8004
- Report:          http://localhost:8005
- Qdrant:          http://localhost:6333

### Database

**Neon PostgreSQL (Serverless)** — no local database required.

- All services connect to Neon cloud database via `DATABASE_URL` in `.env`
- 10 tables: users, regions, satellite_images, spectral_indices, computed_indices, image_bounds, changes, reports, alerts, weather_records
- Computed indices cached in DB (zstd-compressed float32 arrays) — ZIPs can be deleted after processing

### Storage

**Google Drive only** (15 GB free tier). Production runs use **RAM-only tmpfs** for all scratch directories; nothing is persisted to disk. ZIPs that were uploaded to Drive are deleted after a successful 3-index compute, and the freed quota is stamped on the `satellite_images.metadata` row (`cleanup_status="deleted"`, `freed_bytes`, `cleanup_at`). See `STATUS.md` § "Phase 5++ Hardening" for the full flow.

### Configuration knobs

| Env var | Default | Effect |
|---|---|---|
| `DRIVE_STORAGE_MODE` | `oauth` | Set or unset Google Drive credentials |
| `DELETE_COPERNICUS_ZIP_AFTER_PROCESS` | `true` | Delete Drive ZIP after compute, leave row-level audit |
| `KEEP_COPERNICUS_ZIP` | `false` | Override (for benchmarking) |
| `PURGE_LOCAL_ZIP_AFTER_CACHE` | `true` | Drop local ZIP once 3-index cache write succeeds |
| `ENABLE_CACHE_FAST_PATHS` | `true` | Skip GPU/Copernicus on repeat `/process/indices` calls |
| `LOCAL_STORAGE_PATH` | `/tmp/geowatch_scratch` | RAM scratch root (must be tmpfs) |
| `TILE_OUTPUT_PATH` | `/tmp/geowatch_tiles` | RAM tile PNG root (must be tmpfs) |
| `FULL_PNG_DOWNSAMPLE` | `1` | Downsample factor for `/process/full_png/{id}/{idx}` (1 = full res) |

## Project Structure

```
GeoWatch/
├── apps/
│   └── frontend/          # Next.js 15 frontend (map/dashboard/alerts/reports/settings)
├── services/
│   ├── express-gateway/   # API Gateway (Node.js + JWT auth)
│   ├── satellite-service/ # Copernicus search/download + Drive upload (FastAPI)
│   ├── processing-service/# NDVI/NDWI/NDBI compute + tile gen + cache (FastAPI, GPU)
│   ├── change-service/    # Temporal change detection + weather context (FastAPI)
│   ├── rag-service/       # Phase 6 RAG pipeline (stub)
│   └── report-service/    # Phase 6 LLM report gen (stub)
├── database/
│   └── migrations/        # SQL migrations (001-004)
├── docker-compose.yml     # 7 services + tmpfs mounts (no local volume)
└── docs/                  # Documentation
```

## Documentation

- [DESIGN.md](design.md) — System design (initial)
- [STATUS.md](STATUS.md) — **Project status with Phase 5++ hardening + Phase 6 prep**
- [ARCHITECTURE.md](ARCHITECTURE.md) — Architecture details (multi-layer map, RAM-only scratch, cache fast paths)
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) — Phase-by-phase plan (now includes 5++ and 6 prep)
- [REQUIREMENTS.md](REQUIREMENTS.md) — Functional + non-functional requirements
- [GPU_IMPLEMENTATION_REPORT.md](GPU_IMPLEMENTATION_REPORT.md) — NVIDIA RTX 2050 CuPy acceleration
- [UI_DESIGN.md](UI_DESIGN.md) — Frontend design system
