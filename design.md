# DESIGN.md

# GeoWatch AI

### AI-Powered Geospatial Monitoring & Advanced RAG Intelligence Platform

Version: 2.1 (Finalized + Phase 5++ hardening)
Last Updated: 2026-07-17

---

## 1. Purpose

This document describes the finalized high-level and low-level design of GeoWatch AI, optimized for:

* Zero-cost infrastructure (100% free tiers)
* Hardware constraints (4GB VRAM, 16GB RAM, 50GB SSD)
* Cloud-first storage (no local file storage)
* Local AI inference (Ollama)

---

## 2. System Overview

GeoWatch AI is an intelligent geospatial monitoring platform that analyzes satellite imagery and generates AI-powered environmental reports using an Advanced Retrieval-Augmented Generation architecture.

The platform consists of:

1. Data Ingestion Layer (Cloud-based)
2. Geospatial Processing Layer (In-memory)
3. Change Detection Engine
4. Advanced RAG Engine
5. Simplified Agent System (3 agents)
6. Reporting Engine
7. Visualization Dashboard

---

## 3. Hardware Constraints

| Component | Specification | Usage |
|-----------|--------------|-------|
| GPU VRAM | 4GB (RTX 2050) | Qwen3 1.5B only |
| RAM | 16GB (9GB free) | Services + Ollama |
| SSD | 50GB (43GB free) | OS + Docker only |
| Storage | Cloud-first | Google Drive + R2 |

---

## 4. Design Principles

* Modular Architecture
* Service-Oriented Design
* Local-First AI (Ollama)
* Explainable AI
* **Cloud-First, Drive-Only Storage** (Phase 5++)
* **RAM-Only Scratch (tmpfs)** (Phase 5++)
* **Cache-First Compute** (Phase 5++)
* Zero-Cost Infrastructure
* Event-Driven Processing
* Geospatial Awareness

---

## 5. High-Level Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    ORACLE CLOUD (FREE)                       │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐       │
│  │ Express  │ │ FastAPI  │ │PostgreSQL│ │ Qdrant   │       │
│  │ Gateway  │ │ Services │ │ +PostGIS │ │ Cloud    │       │
│  │ (200MB)  │ │ (1.5GB)  │ │ (500MB)  │ │ (1GB)    │       │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘       │
└─────────────────────────────────────────────────────────────┘
                           │
                           ↓
┌─────────────────────────────────────────────────────────────┐
│                    YOUR LAPTOP (4GB VRAM)                    │
│  ┌──────────┐ ┌──────────┐                                  │
│  │ Ollama   │ │ Frontend │                                  │
│  │ Qwen3    │ │ Next.js  │                                  │
│  │ 1.5B     │ │ (Vercel) │                                  │
│  │ (2GB)    │ │          │                                  │
│  └──────────┘ └──────────┘                                  │
└─────────────────────────────────────────────────────────────┘
                           │
                           ↓
┌─────────────────────────────────────────────────────────────┐
│                    FREE CLOUD STORAGE                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                    │
│  │ Google   │ │Cloudflare│ │ Copernicus│                   │
│  │ Drive    │ │ R2       │ │ Hub       │                   │
│  │ (15GB)   │ │ (10GB)   │ │ (Free API)│                   │
│  └──────────┘ └──────────┘ └──────────┘                    │
└─────────────────────────────────────────────────────────────┘
```

---

## 6. Repository Structure

```text
GeoWatchAI/
│
├── apps/
│   └── frontend/                 # Next.js 15 frontend
│       ├── src/
│       │   ├── app/              # Pages (App Router)
│       │   ├── components/       # UI components
│       │   └── lib/              # Utilities, types, API
│       ├── package.json
│       └── tailwind.config.js
│
├── services/
│   ├── satellite-service/        # FastAPI - Data ingestion
│   ├── processing-service/       # FastAPI - Image processing
│   ├── rag-service/              # FastAPI - RAG pipeline
│   └── agent-service/            # FastAPI - Agent orchestration
│
├── packages/
│   └── shared/                   # Shared types and utilities
│
├── database/
│   └── migrations/               # PostgreSQL migrations
│
├── docker/                       # Docker configurations
│   ├── docker-compose.yml
│   ├── Dockerfile.frontend
│   └── Dockerfile.backend
│
├── docs/                         # Documentation
│   ├── ARCHITECTURE.md
│   ├── REQUIREMENTS.md
│   ├── API.md
│   ├── DEPLOY.md
│   └── RAG_EVAL.md
│
├── DESIGN.md                     # This file
└── README.md
```

---

## 7. Frontend Design

### Technology Stack

| Technology | Version | Purpose |
|-----------|---------|---------|
| Next.js | 15 | React framework |
| TypeScript | 5.7+ | Type safety |
| Tailwind CSS | 3.4+ | Styling |
| Leaflet | 1.9+ | Maps |
| React-Leaflet | 5.0+ | React Leaflet wrapper |
| Recharts | 2.15+ | Charts |
| Framer Motion | 11+ | Animations |
| Lucide React | 0.468+ | Icons |
| React Hook Form | 7.54+ | Forms |
| Zod | 3.24+ | Validation |

### Pages

```text
/               → Redirects to /dashboard
/dashboard      → Stats, charts, alerts overview
/map            → Interactive map with layers
/reports        → Filterable report list
/alerts         → Alert center with severity filters
/settings       → Profile, notifications, regions, data sources
```

### Components

```text
Sidebar         → Collapsible navigation sidebar
Navbar          → Top bar with search and notifications
StatCard        → Statistics display card
AlertCard       → Alert notification with severity
ReportCard      → Report preview with risk level
Badge           → Status badge
Charts          → Bar, Pie, Line charts (Recharts)
MapView         → Leaflet map wrapper
TimelineSlider  → Date range slider
```

### Theme

* Dark mode (nature-inspired)
* Primary: Green (#22c55e) - Environmental
* Secondary: Blue (#3b82f6) - Water
* Accent: Purple (#a855f7) - Urban
* Alert colors: Green/Yellow/Orange/Red

---

## 8. Backend Design

### Technology Stack

| Service | Framework | Port | RAM |
|---------|----------|------|-----|
| Express Gateway | Node.js/Express | 3001 | 200MB |
| Satellite Service | FastAPI | 8001 | 300MB |
| Processing Service | FastAPI | 8002 | 500MB |
| RAG Service | FastAPI | 8004 | 300MB |
| Agent Service | FastAPI | 8005 | 200MB |

### Communication Flow

```text
Frontend (Vercel)
    ↓ HTTPS
Express Gateway (Oracle Cloud)
    ↓ HTTP
FastAPI Services (Oracle Cloud)
    ↓ Internal
PostgreSQL / Qdrant (Oracle Cloud)
```

---

## 9. Database Design

### PostgreSQL + PostGIS

Tables:

```text
users
    - id, email, password_hash, name, role, created_at

regions
    - id, user_id, name, coordinates (GEOMETRY), area, created_at

satellite_images
    - id, region_id, date, cloud_cover, image_url, metadata (JSONB)

changes
    - id, region_id, previous_image_id, current_image_id,
      vegetation_change, water_change, urban_change, severity, detected_at

reports
    - id, region_id, change_id, title, summary, content,
      risk_level, recommendations (JSONB), generated_at

alerts
    - id, region_id, type, severity, message, read, created_at

weather_records
    - id, region_id, date, temperature, rainfall, humidity, wind_speed
```

Relationships:

```text
User 1:N Region
Region 1:N SatelliteImage
Region 1:N Change
Change 1:1 Report
Region 1:N Alert
Region 1:N WeatherRecord
```

### Qdrant (Vector Database)

Collections:

```text
environment_docs     - Environmental documents and research
historical_reports   - Past generated reports
weather_records      - Weather data embeddings
government_guidelines - Regulatory documents
```

Metadata fields:

```text
location (float vector)
date (keyword)
event_type (keyword)
severity (keyword)
```

---

## 10. Data Ingestion Service

### Satellite Sources (Free)

| Source | API | Data |
|--------|-----|------|
| Copernicus Hub | OGC API | Sentinel-2 (10m) |
| USGS EarthExplorer | REST API | Landsat-8/9 (30m) |
| Open-Meteo | REST API | Weather data (free, no API key) |

### Weather Data Source: Open-Meteo

| Feature | Details |
|---------|---------|
| API | https://archive-api.open-meteo.com/v1/archive |
| Auth | None (free, no API key required) |
| Data | Historical weather: temperature, precipitation, wind |
| Rate Limit | 10,000 requests/day |
| Usage | Change detection context, report generation |

### Workflow

```text
1. User defines region coordinates
    ↓
2. Satellite Service queries Copernicus API
    ↓
3. Download image to memory (not disk)
    ↓
4. Process in-memory (cloud removal, normalization)
    ↓
5. Upload processed tiles → Google Drive
    ↓
6. Store metadata → PostgreSQL
    ↓
7. Fetch weather data → Open-Meteo API
    ↓
8. Store weather → PostgreSQL (weather_records)
    ↓
9. Delete original from memory
```

### Input/Output

Input:

```text
Region Coordinates: [lat, lng] or GeoJSON
Date Range: start_date, end_date
Cloud Cover Max: 0-100%
```

Output:

```text
Processed Image Tiles → Google Drive
Metadata → PostgreSQL
```

---

## 11. Image Processing Pipeline

### Steps

```text
1. Load image (windowed reading via Rasterio)
    ↓
2. Remove clouds (mask-based)
    ↓
3. Normalize bands (min-max scaling)
    ↓
4. Crop to region of interest
    ↓
5. Generate indices (NDVI, NDWI, NDBI)
    ↓
6. Tile to 256x256 patches
    ↓
7. Upload tiles → Google Drive
```

### Libraries

* Rasterio (COG reading)
* GDAL (geospatial operations)
* NumPy (array operations)
* OpenCV (image processing)

---

## 12. Change Detection Engine

### Input

```text
Previous Image (cached zstd-compressed float32 arrays OR Copernicus ZIP)
Current Image (cached zstd-compressed float32 arrays OR Copernicus ZIP)
```

> **Phase 5+:** cached zstd-compressed arrays from `computed_indices` table are loaded FIRST.
> Copernicus ZIP extraction is only used as a slow-path fallback when the cache is cold.

### Process

```text
1. Cache check (compute_index_table)
    ├─ HIT: decompress zstd → float32 (~45 MB per array)
    └─ MISS: extract bands from ZIP → GPU compute → cache write
    ↓
2. Difference Calculation (pixel-wise subtraction)
    ↓
3. Thresholding (adaptive thresholds)
    ↓
4. Classification (vegetation/water/urban)
    ↓
5. Vectorization (polygon generation)
```

### Output

```text
Vegetation Loss: area (km²), percentage, severity
Water Reduction: area (km²), percentage, severity
Urban Expansion: area (km²), percentage, severity
Change Map: GeoJSON polygons
Audit markers: cleanup_status, freed_bytes (when Drive ZIP deleted)
```

---

## 13. Advanced RAG Design

### Pipeline

```text
Detected Change Event
        ↓
Query Construction
        ↓
Hybrid Retrieval (BM25 + Vector)
        ↓
Reranking (BGE-Reranker-v2)
        ↓
Context Assembly
        ↓
LLM Generation (Qwen3 1.5B)
        ↓
Final Report
```

### Components

| Component | Model/Service | Purpose |
|-----------|--------------|---------|
| Embedding | BGE-M3 | Convert docs to vectors |
| Vector DB | Qdrant Cloud | Store/search embeddings |
| Reranker | BGE-Reranker-v2-M3 | Improve precision |
| LLM | Qwen3 1.5B (Ollama) | Generate text |

---

## 14. Agent System (Simplified)

### 3-Agent Architecture

```text
Planner Agent
    ↓
Retriever Agent
    ↓
Report Agent
```

### Agent Responsibilities

| Agent | Role | Tools |
|-------|------|-------|
| Planner | Analyze change, determine info needed | Change data, region info |
| Retriever | Fetch relevant documents | Qdrant search, BM25 |
| Report | Generate final report | LLM, templates |

---

## 15. LLM Layer

### Runtime

* Engine: Ollama (local)
* Model: Qwen3 1.5B
* VRAM: ~2GB
* RAM: ~2GB

### Usage Rules

* Only ONE LLM loaded at a time
* Kill Ollama after report generation
* Fallback: Phi-3 Mini 3.8B for complex reports

### Tasks

* Explanation of changes
* Summarization of findings
* Recommendations generation
* Risk assessment

---

## 16. Report Generation (Phase 6 — partial)

### Input

* Detected change data
* Historical reports (from Qdrant)
* Weather data
* Retrieved context (from RAG)

### Output

```text
Environmental Report
    - Summary
    - Detailed Analysis
    - Risk Assessment
    - Recommendations
    - Data Visualization
```

### Storage (Phase 5++ alignment)

* Report content → **Google Drive** (15 GB free tier; primary persistent store)
* Metadata → PostgreSQL (Neon)
* Embeddings → Qdrant Cloud (Phase 6)
* Archived Z2 + Cloudflare R2 → deferred; only added if Drive quota fills up.

---

## 17. Alert System

### Channels

| Channel | Service | Limit |
|---------|---------|-------|
| Dashboard | Built-in | Unlimited |
| Telegram | Telegram Bot API | Unlimited |
| Email | Gmail SMTP | 500/day |

### Severity Levels

```text
LOW      - Minor changes, informational
MEDIUM   - Notable changes, monitoring advised
HIGH     - Significant changes, action recommended
CRITICAL - Severe changes, immediate attention required
```

---

## 18. Security Design

### Authentication

* JWT tokens (24h expiry)
* Password hashing (bcrypt)

### Authorization

* Role-Based Access Control (RBAC)
* Roles: Admin, User

### Security Measures

* HTTPS everywhere
* CORS configuration
* Rate limiting
* Input validation (Zod)
* Environment variables for secrets

---

## 19. Deployment Architecture

### Free Tier Infrastructure

| Component | Platform | Cost |
|-----------|----------|------|
| Frontend | Vercel Hobby | Free |
| Backend | Oracle Cloud Always-Free | Free |
| PostgreSQL | Oracle Cloud (same instance) | Free |
| Qdrant | Qdrant Cloud Free Tier | Free |
| Ollama | Your Laptop | Free |
| Satellite Images | Google Drive (15GB) | Free |
| Reports | Cloudflare R2 (10GB) | Free |

### Resource Allocation

```text
ORACLE CLOUD (4 cores, 24GB RAM)
├── Express.js: 200MB
├── FastAPI Services: 1.5GB
├── PostgreSQL: 500MB
└── Total: ~2.2GB (of 24GB)

YOUR LAPTOP
├── Ollama (Qwen3 1.5B): 2GB VRAM, 2GB RAM
├── Frontend: Browser only
└── Total: 2GB VRAM (of 4GB)
```

---

## 20. Performance Targets

| Metric | Target | Strategy |
|--------|--------|----------|
| Dashboard load | <2s | Static generation, CDN |
| Map tile render | <1s | Leaflet tile caching |
| RAG query | <5s | Pre-computed embeddings |
| Report generation | <30s | Async processing |
| Change detection | <60s | Optimized NumPy |
| Satellite download | <30s | COG windowed reading |

---

## 21. Storage Strategy

### Cloud Allocation

| Service | Free Limit | Usage |
|---------|-----------|--------|
| Google Drive | 15GB | **Only persistent blob store** (Z2s, tile overviews, future reports) |
| tmpfs `/tmp` | 2 GB / 4 GB / 2 GB | **RAM-only scratch** for all 4 worker services (satellite, processing, change) |
| Qdrant Cloud | 1GB | Vector embeddings (Phase 6) |
| Oracle Cloud | 50GB boot | Application code (DB lives in Neon) |
| Cloudflare R2 | 10GB | (Deferred) — only added if Drive fills |

### Data Flow (Drive-only / RAM-only / cache-first)

```text
Copernicus API → /tmp (tmpfs 2 GB satellite) → FastAPI satellite-svc
                                                ↓
                                  Google Drive (upload ZIP)
                                                ↓
                                  /tmp (tmpfs 4 GB processing) → FastAPI processing-svc
                                                ↓
                                  PostgreSQL (computed_indices zstd arrays)
                                                ↓
                                  DELETE Drive ZIP + audit trail
                                                ↓
                                  Frontend GET /process/state/{id}    (50 ms)
                                                ↓
                                  Frontend GET /process/full_png/...  (StreamingResponse PNG from cache)
                                                ↓
                                  Leaflet ImageOverlay × 3 (NDVI, NDWI, NDBI)

  Wiped at exit:
    - /tmp scratch (tmpfs)
    - /tmp tile overviews (tmpfs)
    - Drive-Z2 (deleted but tracked in metadata.cleanup_status='deleted')

  Persist all restarts:
    - Drive (Google Drive ZIPs + tile overviews)
    - PostgreSQL (Neon, serverless)
    - Qdrant (Phase 6)
```

---

## 22. Design Decisions

| Decision | Reason |
|----------|--------|
| PostgreSQL + PostGIS | Geospatial queries, free on Oracle / on Neon in Phase 5++ |
| **Neon (Serverless PostgreSQL)** | Phase 5++ migration; no local Postgres container |
| Qdrant Cloud | Free 1GB, no self-hosting needed |
| Ollama | Free local LLM inference |
| Qwen3 1.5B | Fits 4GB VRAM, good quality |
| BGE-M3 | Free, multilingual embeddings |
| Next.js 15 | Modern frontend, Vercel deploy |
| Leaflet | Lightweight, open-source |
| **Google Drive (only persistent blob)** | 15GB free; replaces R2 as primary store in Phase 5++ |
| **tmpfs (RAM-only scratch)** | Phase 5++: replaces satellite_storage named volume; no local persistence |
| **Drive delete + JSONB audit** | `cleanup_status='deleted'`, `freed_bytes` stamped — keeps workflow reproducible |
| **`store_satellite_image` UPSERT preserves workflow** | Re-fetching same image must not wipe Drive markers |
| **`/process/full_png/{id}/{idx}` streaming** | Phase 6 prep: full-res image PNG from cached float32, no Drive round-trip |
| **`/process/state/{id}` lookup** | Phase 6 prep: 3 SQL queries, ~50 ms — drives the row UI state machine |
| Oracle Cloud | 24GB RAM always-free (production target) |
| Open-Meteo | Free weather API, no API key required |

---

## 22.a Reserved Future Replacements

| Decision | Reason |
|----------|--------|
| Cloudflare R2 → never activated | Drive is sufficient at 15 GB when ZIPs are deleted after compute |
| Local Postgres container | Neon free tier replaces it |

---

## 23. Future Extensions

* Multi-region monitoring
* Flood prediction
* Wildfire detection
* Drone integration
* Mobile applications
* IoT sensors
* Multi-modal RAG
* Real-time satellite updates

---

## 24. Conclusion

GeoWatch AI is designed as a modular geospatial intelligence platform optimized for zero-cost infrastructure and constrained hardware. By leveraging free cloud tiers, local AI inference, and cloud-first storage, the platform provides powerful environmental analysis without any subscription costs.