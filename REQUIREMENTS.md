# REQUIREMENTS.md

# GeoWatch AI - Project Requirements

Version: 1.2
Last Updated: 2026-07-17 (Phase 5++ Drive-only / RAM-only)

---

## 1. Executive Summary

GeoWatch AI is an AI-powered geospatial monitoring platform that analyzes satellite imagery and generates environmental reports. This document defines all functional and non-functional requirements for the project.

**Key Constraints:**
- Zero cost infrastructure (100% free tiers)
- Hardware: 4GB VRAM, 16GB RAM, 50GB SSD
- **Cloud-first storage (Google Drive is the ONLY persistent blob store)** — RAM-only `tmpfs` scratch on all 4 worker services
- Local AI inference (Ollama)

---

## 2. Functional Requirements

### 2.1 User Management

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-UM-001 | User registration with email/password | High |
| FR-UM-002 | User login with JWT authentication | High |
| FR-UM-003 | Password reset via email | Medium |
| FR-UM-004 | Role-based access (Admin, User) | High |
| FR-UM-005 | User profile management | Low |

### 2.2 Region Management

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-RM-001 | Create monitoring region (coordinates) | High |
| FR-RM-002 | List user's monitored regions | High |
| FR-RM-003 | Edit region parameters | Medium |
| FR-RM-004 | Delete region | Medium |
| FR-RM-005 | Import region from GeoJSON | Low |

### 2.3 Satellite Data Ingestion

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-SI-001 | Fetch Sentinel-2 imagery from Copernicus | High |
| FR-SI-002 | Fetch Landsat imagery from USGS | Medium |
| FR-SI-003 | Filter by date range | High |
| FR-SI-004 | Filter by cloud cover (<20%) | High |
| FR-SI-005 | Store metadata in PostgreSQL | High |
| FR-SI-006 | Upload processed tiles to Google Drive | High |
| FR-SI-007 | Schedule automatic updates | Medium |

### 2.4 Image Processing

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-IP-001 | Cloud removal from imagery | High |
| FR-IP-002 | Band normalization | High |
| FR-IP-003 | Region cropping | High |
| FR-IP-004 | Generate NDVI (vegetation index) | High |
| FR-IP-005 | Generate NDWI (water index) | High |
| FR-IP-006 | Generate NDBI (urban index) | Medium |
| FR-IP-007 | Tile processing (256x256) | High |

### 2.5 Change Detection

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-CD-001 | Compare two satellite images | High |
| FR-CD-002 | Detect vegetation changes | High |
| FR-CD-003 | Detect water body changes | High |
| FR-CD-004 | Detect urban expansion | High |
| FR-CD-005 | Calculate change severity | High |
| FR-CD-006 | Generate change polygons (GeoJSON) | Medium |
| FR-CD-007 | Historical change analysis | Medium |

### 2.6 RAG System

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-RAG-001 | Embed documents using BGE-M3 | High |
| FR-RAG-002 | Store embeddings in Qdrant | High |
| FR-AG-003 | Hybrid retrieval (BM25 + Vector) | High |
| FR-RAG-004 | Rerank results (BGE-Reranker) | High |
| FR-RAG-005 | Query with natural language | High |
| FR-RAG-006 | Context-aware responses | High |

### 2.7 Report Generation

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-RG-001 | Generate environmental report | High |
| FR-RG-002 | Include change analysis | High |
| FR-RG-003 | Include risk assessment | High |
| FR-RG-004 | Include recommendations | High |
| FR-RG-005 | Export as PDF | Medium |
| FR-RG-006 | Store in Cloudflare R2 | High |
| FR-RG-007 | Generate from natural language query | Medium |

### 2.8 Alert System

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-AS-001 | Create alerts on change detection | High |
| FR-AS-002 | Severity levels (Low/Medium/High/Critical) | High |
| FR-AS-003 | Dashboard notifications | High |
| FR-AS-004 | Telegram notifications | Medium |
| FR-AS-005 | Email notifications | Medium |
| FR-AS-006 | Mark alerts as read | High |
| FR-AS-007 | Alert filtering by severity | Medium |

### 2.9 Weather Data Integration

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-WD-001 | Fetch historical weather from Open-Meteo API | High |
| FR-WD-002 | Store weather records in PostgreSQL | High |
| FR-WD-003 | Weather-aware severity scoring | Medium |
| FR-WD-004 | Weather context in change detection | Medium |
| FR-WD-005 | WeatherWidget with real data | Medium |
| FR-WD-006 | Weather data in report generation | High |

### 2.10 Dashboard

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-DB-001 | Display statistics (regions, changes, alerts) | High |
| FR-DB-002 | Interactive map with regions | High |
| FR-DB-003 | Change detection charts | High |
| FR-DB-004 | Recent alerts list | High |
| FR-DB-005 | Recent reports list | High |
| FR-DB-006 | Timeline visualization | Medium |

### 2.11 Map View

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-MV-001 | Interactive Leaflet map | High |
| FR-MV-002 | Multiple tile layers (Dark/Satellite/Terrain) | High |
| FR-MV-003 | Region markers | High |
| FR-MV-004 | Layer toggle (Vegetation/Water/Urban) | High |
| FR-MV-005 | Date range slider | Medium |
| FR-MV-006 | Filter by severity | Medium |
| FR-MV-007 | Fullscreen mode | Low |
| FR-MV-008 | Export map data | Low |

---

## 3. Non-Functional Requirements

### 3.1 Performance

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-PERF-001 | Dashboard load time | <2 seconds |
| NFR-PERF-002 | Map tile render | <1 second |
| NFR-PERF-003 | RAG query response | <5 seconds |
| NFR-PERF-004 | Report generation | <30 seconds |
| NFR-PERF-005 | Change detection | <60 seconds |
| NFR-PERF-006 | Satellite download | <30 seconds |
| NFR-PERF-007 | `/process/state/{id}` lookup | <100 ms (3 lightweight SQL queries) |
| NFR-PERF-008 | `/process/indices` cache hit | <2 s (no GPU, no GPU/Copernicus round-trip) |
| NFR-PERF-009 | `/process/full_png/{id}/{idx}` cache hit | <20 s for 10980×10980 |
| NFR-PERF-010 | Row workflow re-fetch (per-region list of 23 images) | <2 s via cached `/process/state` |

### 3.1.a Hard rules (added in Phase 5++)

- **No named Docker volume** for blob storage. Only `tmpfs` for `/tmp` (2 GB / 4 GB / 2 GB).
- **No local fallback when Drive quota is exhausted** — surface the OAuth `invalid_grant` quarantine, present a reauth UI. Don't silently persist to a `local_storage` dir.
- **Re-fetching the same `image_id` must NOT wipe `metadata.storage`/`drive_id`/`cleanup_status`** — these workflow markers survive UPSERT.
- **Map sidebar layer toggles are multi-select**, not radio-select — NDVI+NWI+NDBI can render simultaneously.

### 3.2 Scalability

| ID | Requirement | Constraint |
|----|-------------|------------|
| NFR-SCA-001 | Concurrent users | 10+ |
| NFR-SCA-002 | Monitored regions | 50+ |
| NFR-SCA-003 | Reports per month | 100+ |
| NFR-SCA-004 | Alert notifications | 500+ |

### 3.3 Security

| ID | Requirement |
|----|-------------|
| NFR-SEC-001 | HTTPS everywhere |
| NFR-SEC-002 | JWT authentication (24h expiry) |
| NFR-SEC-003 | Password hashing (bcrypt) |
| NFR-SEC-004 | CORS configuration |
| NFR-SEC-005 | Rate limiting |
| NFR-SEC-006 | Input validation |
| NFR-SEC-007 | Environment variable secrets |

### 3.4 Reliability

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-REL-001 | System uptime | 99% |
| NFR-REL-002 | Data backup frequency | Daily |
| NFR-REL-003 | Recovery time | <30 minutes |
| NFR-REL-004 | Error handling | Graceful |

### 3.5 Usability

| ID | Requirement |
|----|-------------|
| NFR-USE-001 | Responsive design (desktop) |
| NFR-USE-002 | Dark mode support |
| NFR-USE-003 | Intuitive navigation |
| NFR-USE-004 | Loading indicators |
| NFR-USE-005 | Error messages |

### 3.6 Compatibility

| ID | Requirement |
|----|-------------|
| NFR-COM-001 | Chrome, Firefox, Safari, Edge |
| NFR-COM-002 | 1920x1080+ resolution |
| NFR-COM-003 | Keyboard navigation |

---

## 4. Hardware Requirements

### 4.1 Development Machine

| Component | Minimum | Recommended | Current |
|-----------|---------|-------------|---------|
| RAM | 16GB | 32GB | 16GB ✅ |
| GPU VRAM | 4GB | 8GB | 4GB ✅ |
| SSD | 50GB | 256GB | 50GB ✅ |
| CPU | 4 cores | 8 cores | 4+ cores ✅ |
| Internet | 10 Mbps | 50 Mbps | 10+ Mbps ✅ |

### 4.2 GPU Requirements

| Model | VRAM Needed | Fit? |
|-------|------------|------|
| Qwen3 8B | ~8GB | ❌ No |
| Qwen3 1.5B | ~2GB | ✅ Yes |
| Phi-3 Mini 3.8B | ~3GB | ✅ Yes |
| BGE-M3 | CPU | ✅ Yes |
| BGE-Reranker | CPU | ✅ Yes |

---

## 5. Software Requirements

### 5.1 Development Tools

| Software | Version | Purpose |
|----------|---------|---------|
| Docker Desktop | Latest | Containerization |
| Docker Compose | v2+ | Multi-container |
| Node.js | 20 LTS | Frontend + Gateway |
| Python | 3.11+ | FastAPI services |
| Git | Latest | Version control |
| Ollama | Latest | Local LLM |
| VS Code | Latest | IDE |

### 5.2 Cloud Services (All Free)

| Service | Free Tier | Purpose |
|---------|----------|---------|
| Oracle Cloud Always-Free | 4 cores, 24GB RAM | Backend hosting |
| Vercel Hobby | 100GB bandwidth | Frontend hosting |
| Google Drive | 15GB | Image storage |
| Cloudflare R2 | 10GB | Report storage |
| Qdrant Cloud | 1GB memory | Vector database |
| GitHub | Unlimited repos | Code hosting |

---

## 6. Data Requirements

### 6.1 Data Sources

| Source | API | Auth | Free Limit |
|--------|-----|------|-----------|
| Copernicus Hub | OGC API | Account | ~500 req/day |
| USGS EarthExplorer | REST | Account | Unlimited |
| Open-Meteo | REST | None | 10,000 req/day |

### 6.2 Data Storage

| Data Type | Storage | Size |
|-----------|---------|------|
| Raw satellite images | Don't store | Process & discard |
| Processed tiles | Google Drive | ~50-200MB each |
| Reports | Cloudflare R2 | ~1-5MB each |
| Metadata | PostgreSQL | ~500MB total |
| Weather data | PostgreSQL | ~10MB total |
| Embeddings | Qdrant Cloud | ~1GB |
| Database backups | Oracle Cloud | ~5GB |

### 6.3 Data Retention

| Data | Retention | Action |
|------|-----------|--------|
| Raw Copernicus ZIPs in /tmp tmpfs | <1 day | Auto-purged on container exit; uploaded to Drive then deleted |
| Sentinel-2 ZIPs in Google Drive | until next compute | Deleted after a successful Process; audit trail on row |
| Tile overview PNGs (256²) | <1 day | RAM-only `/tiles` mount; auto-regenerable from cached arrays |
| Computed zstd float32 arrays | Indefinite | In Neon PostgreSQL `computed_indices` table |
| Weather data | 365 days | Keep in PostgreSQL |
| Reports | Indefinite | (Phase 6) Generated, kept in PostgreSQL + Drive |
| Alerts | 30 days | Archive old alerts |
| Embeddings | Indefinite | Keep in Qdrant (Phase 6) |

> Note: Phase 5++ **removed the planned Cloudflare R2 layer** — all blobs live in **Google Drive** (15 GB free tier) or RAM-only tmpfs. R2 may return for Phase 6 reports if Drive quota fills up.

---

## 7. API Requirements

### 7.1 Express Gateway API

| Endpoint | Method | Auth | Rate Limit |
|----------|--------|------|------------|
| /api/auth/login | POST | No | 10/min |
| /api/auth/register | POST | No | 5/min |
| /api/regions | GET | Yes | 100/min |
| /api/regions | POST | Yes | 10/min |
| /api/regions/:id | GET | Yes | 100/min |
| /api/regions/:id | PUT | Yes | 10/min |
| /api/regions/:id | DELETE | Yes | 5/min |
| /api/changes | GET | Yes | 100/min |
| /api/changes/:id | GET | Yes | 100/min |
| /api/reports | GET | Yes | 100/min |
| /api/reports/:id | GET | Yes | 100/min |
| /api/reports/generate | POST | Yes | 5/min |
| /api/alerts | GET | Yes | 100/min |
| /api/alerts/:id/read | PUT | Yes | 10/min |
| /api/stats | GET | Yes | 50/min |

### 7.2 FastAPI Service APIs

#### Satellite Service (8001)

| Endpoint | Method | Description |
|----------|--------|-------------|
| /health | GET | Health check |
| /satellite/fetch | POST | Fetch satellite data (UPSERT preserves workflow state) |
| /satellite/download/{image_id} | POST | Download ZIP + upload to Google Drive |
| /satellite/cleanup/{image_id} | POST | Delete Drive ZIP + write cleanup audit |
| /satellite/drive/reauth/start | POST | Begin OAuth reauth flow |
| /satellite/drive/reauth/complete | POST | Finalize Drive OAuth with consent code |
| /satellite/metadata | GET | Get image metadata |
| /satellite/list | GET | List available images |

#### Processing Service (8002)

| Endpoint | Method | Description |
|----------|--------|-------------|
| /health | GET | Health check |
| /process/analyze | POST | Process image |
| /process/indices | POST | Generate indices (cache fast path) |
| /process/tiles | POST | Generate tiles (cache fast path) |
| /process/state/{image_id} | GET | Fast workflow-state lookup (~50 ms) |
| /process/full_png/{image_id}/{index_name} | GET | Stream full-res colormap PNG from cached array |

#### Change Service (8003)

| Endpoint | Method | Description |
|----------|--------|-------------|
| /health | GET | Health check |
| /change/detect | POST | Detect changes |
| /change/history | GET | Get change history |
| /change/statistics | GET | Get statistics |
| /weather/:region_id | GET | Get weather data for region |
| /weather/fetch | POST | Fetch weather from Open-Meteo |

#### RAG Service (8004)

| Endpoint | Method | Description |
|----------|--------|-------------|
| /health | GET | Health check |
| /rag/query | POST | Query RAG system |
| /rag/embed | POST | Embed document |
| /rag/search | POST | Search vectors |

#### Report Service (8005)

| Endpoint | Method | Description |
|----------|--------|-------------|
| /health | GET | Health check |
| /report/generate | POST | Generate report |
| /report/:id | GET | Get report |
| /report/:id/download | GET | Download report |

---

## 8. UI Requirements

### 8.1 Pages

| Page | Route | Components |
|------|-------|------------|
| Dashboard | /dashboard | StatCards, Charts, Alerts, Reports |
| Map | /map | MapView, LayerPanel, TimelineSlider |
| Reports | /reports | ReportCard, Search, Filters |
| Alerts | /alerts | AlertCard, SeverityFilter |
| Settings | /settings | Profile, Notifications, Regions |

### 8.2 Components

| Component | Description |
|-----------|-------------|
| Sidebar | Collapsible navigation |
| Navbar | Top bar with search |
| StatCard | Statistics display |
| AlertCard | Alert notification |
| ReportCard | Report preview |
| Badge | Status badge |
| Charts | Bar, Pie, Line |
| MapView | Leaflet wrapper |
| TimelineSlider | Date range |

### 8.3 Theme

| Element | Color |
|---------|-------|
| Background | #0a0a0a |
| Surface | #141414 |
| Primary | #22c55e (Green) |
| Secondary | #3b82f6 (Blue) |
| Accent | #a855f7 (Purple) |
| Danger | #ef4444 (Red) |
| Warning | #f59e0b (Amber) |

---

## 9. Deployment Requirements

### 9.1 Development

| Requirement | Specification |
|-------------|--------------|
| Local Docker | All services |
| Ollama | Local inference |
| Frontend | localhost:3000 |
| Backend | localhost:3001 |

### 9.2 Production

| Component | Platform | Configuration |
|-----------|----------|---------------|
| Frontend | Vercel | Auto-deploy from GitHub |
| Backend | Oracle Cloud | Docker Compose |
| Database | Oracle Cloud | PostgreSQL container |
| Vector DB | Qdrant Cloud | Managed service |
| Storage | Google Drive + R2 | API integration |

### 9.3 CI/CD

| Stage | Tool | Trigger |
|-------|------|---------|
| Lint | ESLint/Ruff | Every commit |
| Test | Jest/Pytest | Every commit |
| Build | Next.js/Docker | Every push |
| Deploy | Vercel/SSH | Main branch |

---

## 10. Testing Requirements

### 10.1 Test Types

| Type | Tool | Coverage |
|------|------|----------|
| Unit | Jest, Pytest | 80%+ |
| Integration | Docker Compose | Critical paths |
| E2E | Playwright | User flows |
| Performance | k6 | Load testing |
| RAG Quality | Custom eval | Retrieval accuracy |

### 10.2 Test Scenarios

| Scenario | Expected Result |
|----------|-----------------|
| User registration | Account created, JWT returned |
| Login | JWT returned, redirect to dashboard |
| Create region | Region saved, appears in list |
| Fetch satellite data | Images downloaded, metadata stored |
| Process image | Clouds removed, indices generated |
| Detect changes | Changes classified, severity assigned |
| Generate report | Report created, stored in R2 |
| Send alert | Notification sent via Telegram |

---

## 11. Documentation Requirements

| Document | Content | Location |
|----------|---------|----------|
| README.md | Setup, usage, architecture | Root |
| ARCHITECTURE.md | System design | docs/ |
| REQUIREMENTS.md | This document | docs/ |
| API.md | Endpoint contracts | docs/ |
| DEPLOY.md | Deployment guide | docs/ |
| RAG_EVAL.md | RAG quality metrics | docs/ |

---

## 12. Acceptance Criteria

### 12.1 MVP (Phase 1)

- [ ] User can register and login
- [ ] User can create monitoring regions
- [ ] System fetches Sentinel-2 imagery
- [ ] System processes images (cloud removal, indices)
- [ ] System detects vegetation/water/urban changes
- [ ] System generates environmental reports
- [ ] Dashboard displays statistics and alerts
- [ ] Map view shows regions and layers

### 12.2 Full Release (Phase 2)

- [ ] RAG system with hybrid retrieval
- [ ] Agent-based report generation
- [ ] Telegram notifications
- [ ] Email notifications
- [ ] Report PDF export
- [ ] Historical analysis
- [ ] Performance targets met

---

## 13. Assumptions

1. User has stable internet connection (10+ Mbps)
2. User has NVIDIA GPU with 4GB+ VRAM
3. Copernicus Hub account is approved
4. Oracle Cloud always-free tier is available
5. Google Drive API access is enabled

---

## 14. Dependencies

| Dependency | Type | Risk |
|------------|------|------|
| Copernicus API | External | Rate limits |
| Oracle Cloud | External | Availability |
| Google Drive API | External | Quota limits |
| Qdrant Cloud | External | Service outage |
| Ollama | Local | VRAM constraints |

---

## 15. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|-----------|
| 4GB VRAM insufficient | LLM won't run | Use Qwen3 1.5B (2GB) |
| Copernicus rate limits | Can't fetch data | Cache processed results |
| Oracle Cloud outage | Backend down | Frontend still works |
| Google Drive full | Can't store tiles | Archive old data |
| Qdrant Cloud limits | Slow retrieval | Prune old vectors |
| Network issues | Slow processing | Retry logic, caching |

---

## 16. Sign-Off

| Role | Name | Date |
|------|------|------|
| Project Owner | - | - |
| Tech Lead | - | - |
| Developer | - | - |

---

**This document serves as the authoritative requirements specification for GeoWatch AI.**