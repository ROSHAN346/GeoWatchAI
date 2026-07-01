# ARCHITECTURE.md

# GeoWatch AI - System Architecture

Version: 1.0
Last Updated: 2026-06-20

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
│                         EXTERNAL SYSTEMS                         │
├─────────────────────────────────────────────────────────────────┤
│  Copernicus Hub    USGS EarthExplorer    Open-Meteo API          │
│  (Satellite)       (Satellite)           (Weather - Free)        │
└──────────┬──────────────┬─────────────────────┬─────────────────┘
           │              │                     │
           ↓              ↓                     ↓
┌─────────────────────────────────────────────────────────────────┐
│                      GEOWATCH AI SYSTEM                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐         │
│  │  Frontend   │    │   Gateway   │    │  Services   │         │
│  │  (Next.js)  │───→│  (Express)  │───→│  (FastAPI)  │         │
│  │  Vercel     │    │  Oracle     │    │  Oracle     │         │
│  └─────────────┘    └─────────────┘    └─────────────┘         │
│         │                  │                   │                │
│         │                  ↓                   ↓                │
│         │           ┌─────────────┐    ┌─────────────┐         │
│         │           │  PostgreSQL │    │   Qdrant    │         │
│         │           │  + PostGIS  │    │   Cloud     │         │
│         │           │  weather_records│ │             │         │
│         │           └─────────────┘    └─────────────┘         │
│         │                                                       │
│         ↓                                                       │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐         │
│  │   Google    │    │ Cloudflare  │    │   Ollama    │         │
│  │   Drive     │    │     R2      │    │   (Local)   │         │
│  │   (15GB)    │    │   (10GB)    │    │  Qwen3 1.5B │         │
│  └─────────────┘    └─────────────┘    └─────────────┘         │
│                                                                 │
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
│  │ - Fetch sat   │  │ - Cloud rem   │  │ - Compare     │  │
│  │ - Store meta  │  │ - Normalize   │  │ - Classify    │  │
│  │ - Schedule    │  │ - Generate    │  │ - Vectorize   │  │
│  │               │  │   indices     │  │ - Weather API │  │
│  └───────────────┘  └───────────────┘  └───────────────┘  │
│                                                             │
│  ┌───────────────┐  ┌───────────────┐                      │
│  │     RAG       │  │    Report     │                      │
│  │   Service     │  │   Service     │                      │
│  │   (8004)      │  │   (8005)      │                      │
│  ├───────────────┤  ├───────────────┤                      │
│  │ - Embed docs  │  │ - Generate    │                      │
│  │ - Vector      │  │   reports     │                      │
│  │   search      │  │ - Store in    │                      │
│  │ - Rerank      │  │   R2          │                      │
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
│  │              PostgreSQL + PostGIS                     │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │                                                     │   │
│  │  users ──┬── regions ──┬── satellite_images         │   │
│  │          │             ├── changes ── reports        │   │
│  │          │             ├── alerts                    │   │
│  │          │             └── weather_records           │   │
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

### 4.1 Satellite Image Processing Flow

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Copernicus  │     │   Memory     │     │   FastAPI    │
│     API      │────→│   (Buffer)   │────→│  Processing  │
└──────────────┘     └──────────────┘     └──────┬───────┘
                                                  │
                          ┌───────────────────────┼───────────────────────┐
                          │                       │                       │
                          ↓                       ↓                       ↓
                   ┌──────────────┐       ┌──────────────┐       ┌──────────────┐
                   │ Google Drive │       │  PostgreSQL  │       │   Qdrant     │
                   │ (Tiles)      │       │  (Metadata)  │       │ (Embeddings) │
                   └──────────────┘       └──────────────┘       └──────────────┘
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
| POST | /satellite/fetch | Satellite | Fetch satellite data |
| POST | /process/analyze | Processing | Process image |
| POST | /change/detect | Change | Detect changes |
| GET | /weather/:region_id | Change | Get weather data |
| POST | /weather/fetch | Change | Fetch from Open-Meteo |
| POST | /rag/query | RAG | Query RAG system |
| POST | /report/generate | Report | Generate report |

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
│  │  ├── report-service (200MB)                         │   │
│  │  └── postgresql (500MB)                             │   │
│  │  Total: ~2.3GB                                      │   │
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
│  │  └── PostgreSQL + PostGIS                           │   │
│  │                                                     │   │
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
      - DATABASE_URL=postgresql://user:pass@postgres:5432/geowatch
      - SATELLITE_SERVICE_URL=http://satellite-service:8001
      - PROCESSING_SERVICE_URL=http://processing-service:8002
      - CHANGE_SERVICE_URL=http://change-service:8003
      - RAG_SERVICE_URL=http://rag-service:8004
      - REPORT_SERVICE_URL=http://report-service:8005
    depends_on:
      - postgres

  satellite-service:
    build: ./services/satellite-service
    ports:
      - "8001:8001"
    environment:
      - DATABASE_URL=postgresql://user:pass@postgres:5432/geowatch
      - COPERNICUS_CLIENT_ID=${COPERNICUS_CLIENT_ID}
      - COPERNICUS_CLIENT_SECRET=${COPERNICUS_CLIENT_SECRET}

  processing-service:
    build: ./services/processing-service
    ports:
      - "8002:8002"
    environment:
      - DATABASE_URL=postgresql://user:pass@postgres:5432/geowatch

  change-service:
    build: ./services/change-service
    ports:
      - "8003:8003"
    environment:
      - DATABASE_URL=postgresql://user:pass@postgres:5432/geowatch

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
      - DATABASE_URL=postgresql://user:pass@postgres:5432/geowatch
      - R2_ACCOUNT_ID=${R2_ACCOUNT_ID}
      - R2_ACCESS_KEY_ID=${R2_ACCESS_KEY_ID}
      - R2_SECRET_ACCESS_KEY=${R2_SECRET_ACCESS_KEY}

  postgres:
    image: postgis/postgis:15-3.4
    environment:
      POSTGRES_DB: geowatch
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  qdrant:
    image: qdrant/qdrant:latest
    ports:
      - "6333:6333"
    volumes:
      - qdrant_data:/qdrant/storage

volumes:
  postgres_data:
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
| Google Drive | 15GB | Process & discard raw |
| Cloudflare R2 | 10GB | Compress reports |
| Ollama | 4GB VRAM | Use 1.5B model |

### 10.2 Future Scaling Path

```
Phase 1: Current (Free Tier)
    ↓
Phase 2: Add Redis (caching)
    ↓
Phase 3: Upgrade Qdrant (more vectors)
    ↓
Phase 4: Add worker nodes (processing)
    ↓
Phase 5: Multi-region deployment
```

---

## 11. Disaster Recovery

### 11.1 Backup Strategy

| Data | Backup Location | Frequency |
|------|----------------|-----------|
| PostgreSQL | Oracle Cloud snapshots | Daily |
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