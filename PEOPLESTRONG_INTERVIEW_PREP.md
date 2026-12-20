# GeoWatch → PeopleStrong SDE Interview Prep

> Assumption: SDE-1 / campus + SDE-2 follow-ups. PeopleStrong is Java/Spring-heavy, so this guide includes how to bridge GeoWatch (Node/Python) to their stack.

---

## 1. Project Analysis (what you built)

**One-line pitch:** GeoWatch AI is an AI-powered geospatial monitoring platform that ingests Sentinel-2 satellite imagery, computes spectral indices (NDVI/NDWI/NDBI) on GPU, caches compressed index arrays in Postgres, and runs pixel-level change detection with weather-aware severity scoring and alerts.

**2-minute pitch:**
> "Users draw regions on a Leaflet map. A Next.js frontend talks to an Express API gateway that handles JWT auth, CORS, helmet, and rate limiting. The gateway proxies to five FastAPI microservices. The satellite service searches the Copernicus CDSE catalogue and downloads Sentinel-2 ZIPs to Google Drive. The processing service extracts bands, computes NDVI/NDWI/NDBI using CuPy on an RTX 2050 with automatic CPU fallback, and stores zstd-compressed float32 arrays in Neon Postgres so the 500 MB ZIPs can be deleted. The change service diffs cached arrays pixel-by-pixel, applies morphological cleaning, extracts polygons with scikit-image/shapely, computes severity with weather adjustments from Open-Meteo, and creates alerts. RAG and report services are currently stubs."

**Architecture (memorize):**

| Component | Tech | Port | Role |
|---|---|---|---|
| Frontend | Next.js 16, React 19, MUI 6, Leaflet, Recharts | 3000 | Map, dashboard, alerts, reports, settings |
| Gateway | Express 4, helmet, cors, morgan, express-rate-limit, http-proxy-middleware | 3001 | Auth, routing, rate limit, proxies |
| Satellite | FastAPI, httpx, Google Drive API | 8001 | CDSE search/download, Drive upload |
| Processing | FastAPI, rasterio/GDAL, NumPy/CuPy, zstd | 8002 | NDVI/NDWI/NDBI, tiles, cache |
| Change | FastAPI, scikit-image, shapely, httpx | 8003 | Change detection, severity, weather |
| RAG | FastAPI, Qdrant client (stub) | 8004 | Vector search (canned responses) |
| Report | FastAPI (stub) | 8005 | Report generation (template text) |
| DB | Neon serverless Postgres + PostGIS | — | 10 tables |
| Vector DB | Qdrant | 6333 | Declared, not actually used |

**Numbers to memorize:**
- 10 tables: `users, regions, satellite_images, spectral_indices, computed_indices, image_bounds, changes, reports, alerts, weather_records`
- Rate limit: 100 req/min/IP on `/api/*`
- JWT: HS256 via `jsonwebtoken`, bcrypt cost 10, `JWT_SECRET`, `JWT_EXPIRY`
- pg pool: `max: 10`, idle 30s, connect timeout 15s
- tmpfs: satellite 2 GB, processing 4 GB, change 2 GB; processing container memory limit 6 GB
- Sentinel-2 bands: NDVI = (B08−B04)/(B08+B04), NDWI = (B03−B08)/(B03+B08), NDBI = (B08−B11)/(B08+B11)
- Change threshold: 0.2; severity weights: vegetation 0.40, water 0.35, urban 0.25
- Tiles: 256×256; full 10980×10980 float32 scene ≈ 460 MB raw, ≈ 45 MB zstd
- Proxy timeouts: 600s satellite/processing, 300s change, 120s weather

**Strong engineering decisions to highlight:**
1. **Microservices split by resource profile** — only processing needs GPU; satellite holds OAuth tokens; change is CPU/raster heavy. Independent scaling/deploy.
2. **Cache-in-DB to delete blobs** — `computed_indices` stores zstd-compressed arrays; after 3 indices are cached, the ZIP is deleted from Drive and audit fields (`cleanup_status`, `freed_bytes`, `cleanup_at`) are stamped on `satellite_images.metadata`.
3. **Memory-safe compression** — streaming zstd compression/decompression with preallocated buffers to avoid 1 GB allocation failures on constrained containers (`processing.py:112`, `processing.py:260`).
4. **Graceful GPU degradation** — CuPy with VRAM headroom check, CPU fallback, chunked colormap, `free_gpu()` (`gpu.py`).
5. **3-tier change detection** — cached DB arrays → ZIP raster extraction → aggregate stats fallback (`detector.py:51`).
6. **Idempotency via UPSERT** — `UNIQUE(image_id, index_name)` + `ON CONFLICT DO UPDATE` on `spectral_indices` and `computed_indices`.
7. **Tenant isolation in SQL** — every route joins `regions` and filters `r.user_id = req.user.id`.

**Honest weaknesses (say these before the interviewer finds them):**
- RAG and report services are stubs, not real LLM/RAG.
- No automated tests.
- Change and weather proxies lack `authenticate` middleware; proxies are mounted before the rate limiter, so `/process`, `/change`, `/weather`, `/satellite` bypass the 100/min limit.
- `psycopg2` is synchronous inside `async def` FastAPI routes, blocking the event loop; long computes run synchronously in HTTP requests (600s timeout) with no job queue.
- No retries/circuit breaker for Copernicus/Drive/Open-Meteo; `store_change` + `create_alert` are separate operations, not one transaction.
- JWT in `localStorage` (XSS risk), no refresh token/revocation.
- Google Drive is an unusual blob store (15 GB free tier) — fine for a project, not production; S3/GCS would be the production choice.
- No observability beyond `/health` and console logs; docs drift (README says Next 15, package.json is Next 16).

---

## 2. What PeopleStrong Actually Asks (from public 2025–26 reports)

- **Process:** 2–3 technical rounds (~60–70 min), sometimes a paper coding test first.
- **DSA:** LeetCode medium: LRU Cache, Sliding Window Maximum, 4Sum, Add Binary Strings, linked-list cycle entry, LCA in BST, subarray sum K, Number of Provinces, unique paths, swap nodes in k-pairs, Word Ladder II, number-to-words, valid parentheses.
- **Core CS:** OOP pillars, compile-time polymorphism, SOLID, DRY refactor, Singleton, ACID, CAP, deadlocks, SQL vs MongoDB, indexing (B+ tree, clustered/nonclustered/covering/composite), JWT, auth vs authz, REST.
- **Java/Spring:** HashMap internals, Java 8 streams, CompletableFuture, multithreading, `final` vs `finally`, `@RestController` vs `@Controller`, `@Transactional`, Spring Security, Spring Boot vs Node.js.
- **Microservices:** monolith vs microservices, service communication, circuit breakers (Resilience4j), retries/idempotency, Kafka (partitions, consumer groups, offsets, broker failure), Redis (data structures, LRU/LFU, eviction, consistency).
- **LLD:** LRU cache, rate limiter, log ingester, BookMyShow.
- **Project deep dive:** "Why this stack?" and detailed fault-tolerance questions.

**Bridge table (memorize — this is your biggest advantage as a non-Java candidate):**

| GeoWatch (what you built) | PeopleStrong / Spring equivalent |
|---|---|
| Express gateway + middleware | Spring Cloud Gateway + servlet filters / `OncePerRequestFilter` |
| `authenticate` / `authorize` middleware | Spring Security filter chain + `@PreAuthorize` |
| Express routes + `pg` | `@RestController` + `JdbcTemplate`/JPA |
| FastAPI + Pydantic models | Spring Boot `@RestController` + Bean Validation |
| `http-proxy-middleware` | `RestTemplate`/`WebClient`/Feign |
| `express-rate-limit` | Bucket4j / Redis rate limiter / Resilience4j |
| FastAPI exception handling | `@ControllerAdvice` + `@ExceptionHandler` |
| `ON CONFLICT` upsert | JPA merge / native upsert |
| CuPy compute worker | Keep Python for ML; Spring orchestrates via queue |

If asked "Have you used Java/Spring?" — be honest: "Not in GeoWatch, which is Node/Python, but here is the exact mapping and I've built these concepts in another stack."

---

## 3. Project Deep-Dive Q&A (likely questions + answers)

**Q1. Walk me through the architecture. Why microservices?**
Five FastAPI services behind an Express gateway plus Next.js and Qdrant. Split by resource profile: processing needs GPU, satellite holds long-lived OAuth tokens and does slow downloads, change is CPU/raster-heavy, RAG/report are stubs. Benefits: independent scaling, deployment, fault isolation, and the ability to use Python for the ML/geospatial stack. Cost: network hops, distributed debugging, no distributed transactions. For a small team a modular monolith would be simpler; I chose microservices here because the GPU box has very different resource requirements from the API/CRUD services.

**Q2. Why an API Gateway? What does yours do?**
Single entry point. Handles helmet, CORS, morgan logging, JWT verification, role authorization, rate limiting (100/min on `/api/*`), routing to `/api/*` CRUD routes, and reverse-proxying to `/satellite`, `/process`, `/rag`, `/weather`, `/change`. Proxies are mounted before `express.json()` so bodies are forwarded raw (`server.js:29-37`). It keeps services stateless with respect to auth and hides internal topology.

**Q3. Why Google Drive instead of S3 or the database?**
Neon free tier is 0.5 GB total, while one Sentinel-2 scene ZIP is ~500 MB. Drive gave 15 GB free with OAuth. Storing blobs in Postgres BYTEA would blow the DB quota. Production would use S3/GCS with lifecycle policies and pre-signed URLs. Tradeoff: Drive is not designed for high-throughput concurrent access; OAuth tokens expire (`invalid_grant`), which is why I added `/drive/health` and a reauth flow.

**Q4. Why store computed indices in Postgres? How do you handle 460 MB arrays?**
Once NDVI/NDWI/NDBI are computed, they are the single source of truth; the ZIP can be deleted, saving Drive quota and making repeat analyses fast. A full 10980×10980 float32 array is ~460 MB raw. Naive `zstd.compress` asked for ~1 GB working memory and crashed the container. I fixed it by:
- level 3 for arrays ≤ 64 MB, level 1 for larger ones (~9–11× ratio),
- streaming compression in 4 MB chunks via `ZstdCompressor.compressobj()`,
- streaming decompression into a preallocated `bytearray` with a 1.5 GB safety cap (`processing.py:112,260`).
Result: ~45 MB stored per index, bounded memory.

**Q5. Explain NDVI/NDWI/NDBI and the band choices.**
- NDVI = (NIR − Red)/(NIR + Red) = (B08 − B04)/(B08 + B04): healthy vegetation reflects NIR and absorbs red.
- NDWI = (Green − NIR)/(Green + NIR) = (B03 − B08)/(B03 + B08): water reflects green and absorbs NIR.
- NDBI = (SWIR − NIR)/(SWIR + NIR) = (B11 − B08)/(B11 + B08): built-up areas reflect SWIR more than NIR.
Range is [−1, 1]; I add `1e-10` to the denominator to avoid division by zero (`gpu.py:75`).

**Q6. How does GPU acceleration work with only 4 GB VRAM?**
CuPy mirrors the NumPy API. `gpu.py` detects CuPy at import; before each operation it estimates memory need (3× array size) and checks free VRAM. If insufficient, it falls back to CPU. Colormapping is chunked 2048×2048 to avoid full-resolution GPU allocations. After every op it deletes arrays and calls `free_gpu()` (frees CuPy memory pool + `gc.collect()`). Any GPU exception falls back to CPU. This makes the service portable: same code runs on a laptop or a GPU box.

**Q7. Walk through change detection and its failure modes.**
`ChangeDetector.detect` (`detector.py:51`):
1. Validate both images and that spectral indices exist.
2. **Fast path:** load all three cached arrays from `computed_indices`, compute `delta = B − A`, mask pixels where `|delta| > 0.2` for any index.
3. Clean mask: binary opening (disk 2), closing (disk 3), remove objects < 50 pixels.
4. Compute per-type change percentages, area in km², percent changed.
5. Severity score = (|veg|·0.40 + |water|·0.35 + |urban|·0.25)·100/50, capped at 100 → LOW/MEDIUM/HIGH/CRITICAL.
6. Weather context from `weather_records`; drought/low-rain/high-temp adjusts severity upward.
7. Store change; if HIGH/CRITICAL, create alert.
Fallbacks: ZIP raster extraction (real polygons via rasterio transform + connected components) → aggregate stats from DB means. Tradeoff: cached path has no transform, so polygons are `None`; that's a known limitation I'd fix by persisting bounds/transform and regenerating polygons.

**Q8. How is authorization enforced?**
JWT middleware verifies the Bearer token and attaches `req.user` (`auth.js:3-17`). Every CRUD query filters by `user_id` or joins `regions` and checks `r.user_id = req.user.id`. Region ownership is verified before satellite search/fetch. `authorize(...roles)` exists for role checks. Gaps I'd fix: change/weather proxies don't call `authenticate`; JWT is stored in localStorage; no token revocation/refresh.

**Q9. How do you ensure idempotency and avoid duplicate rows?**
`computed_indices` and `spectral_indices` have `UNIQUE(image_id, index_name)` and use `ON CONFLICT DO UPDATE`. `image_bounds` has `UNIQUE(image_id)`. ZIP cleanup stamps metadata idempotently and removes `drive_id`. That means retries don't create duplicate index rows. What's missing: an idempotency key on the `/change/detect` endpoint, so repeated detect calls create new `changes` rows.

**Q10. How does the system handle failures?**
- Gateway proxy errors return 502 with service-specific messages; 600s timeouts for long operations.
- GPU OOM/missing CuPy → CPU fallback.
- Drive unhealthy → `/health` reports degraded, download returns 503 rather than pretending success.
- Change detection falls back from cache → raster → stats.
- Missing: retries with exponential backoff, circuit breakers, async job queue for long computes, dead-letter handling, and transaction wrapping for change+alert.

**Q11. Why PostgreSQL + PostGIS? What indexes do you use?**
Relational data with ACID plus geospatial polygons and spatial queries. PostGIS gives `GEOMETRY(POLYGON, 4326)`, `ST_Centroid`, `ST_AsGeoJSON`, `ST_GeomFromGeoJSON`. Indexes: GiST on `regions.coordinates` and on the `image_bounds` envelope expression; GIN on `changes.weather_context` JSONB; composite `(region_id, severity)` and `(region_id, detected_at DESC)`; unique `(image_id, index_name)` for upserts. GiST is for spatial/range search; GIN for JSONB containment; B-tree for equality/range/sort.

**Q12. Trace a request end-to-end.**
User registers/logs in → bcrypt compare → JWT returned. Creates a region (GeoJSON polygon stored as PostGIS geometry). Searches satellite imagery → gateway verifies region ownership, forwards to satellite-service → CDSE OData search. Downloads image → ZIP to Drive, metadata row in `satellite_images`. Calls `/process/indices` → processing loads ZIP (local tmpfs or Drive), reads bands with rasterio, computes indices on GPU, normalizes/colormaps/tiles, zstd-compresses and upserts arrays, optionally deletes Drive ZIP. Calls `/change/detect` → cached arrays → deltas → mask → morphology → severity + weather → `changes` + `alerts`. Frontend reads via `/api/changes`, `/api/alerts`, `/api/stats`.

**Q13. How would you scale this to millions of users?**
- Move long compute/downloads to an async job queue (SQS/RabbitMQ/Kafka + worker pool); API returns `job_id`, frontend polls or gets websocket updates.
- Replace Drive with S3/GCS + lifecycle rules; serve tiles via CDN.
- Cache hot reads (region stats, image state) in Redis; cache-aside with TTL jitter.
- Stateless services behind a load balancer; autoscale processing workers separately (GPU node pool).
- Postgres: connection pooler (PgBouncer), read replicas, partitioning by `region_id`/time for `changes`/`alerts`; Neon already separates storage/compute.
- Add observability (OpenTelemetry traces, Prometheus metrics, structured logs with request IDs).
- Add distributed rate limiting in Redis, tenant quotas, and idempotency keys.

**Q14. What's the biggest weakness and how would you fix it?**
No async job execution — a 10980×10980 compute runs inside an HTTP request with a 600s proxy timeout. Fix: job table + queue + workers, status endpoint, retries with backoff, idempotency. Second: no tests — add unit tests for index math/severity/mask, integration tests with Testcontainers/Postgres, contract tests for gateway-service boundaries. Third: auth gaps on change/weather proxies and rate limiting only on `/api/*`.

**Q15. Why this tech stack?**
Python for geospatial/ML ecosystem (rasterio, GDAL, NumPy/CuPy, scikit-image, shapely) — Java has no comparable turnkey raster stack. Node/Express for a lightweight I/O proxy gateway. Next.js/React for the map-heavy UI. Postgres/PostGIS for relational + spatial + ACID. Each choice is driven by the workload, not novelty.

---

## 4. Core CS / Java / Spring / Backend Q&A

### OOP & Java
**Q. Four pillars with examples.**
Encapsulation — private fields + methods (`ChangeDetector` hides threshold logic). Abstraction — Pydantic models / interfaces hide implementation. Inheritance — `CopernicusClient` variants / base classes. Polymorphism — `gpu_compute_index` switches on operation; same call site, different behavior.

**Q. Compile-time vs runtime polymorphism.**
Overloading (same name, different parameter lists) resolves at compile time. Overriding (`@Override`, same signature in subclass) resolves at runtime via dynamic dispatch.
```java
class Calculator { int add(int a, int b){ return a+b; } double add(double a, double b){ return a+b; } } // compile-time
class Animal { void speak(){ System.out.println("..."); } }
class Dog extends Animal { @Override void speak(){ System.out.println("woof"); } } // runtime
```

**Q. Abstract class vs interface.**
Abstract class: single inheritance, can have state/constructors/concrete methods. Interface: multiple inheritance of type, `default`/`static` methods since Java 8, `private` methods since Java 9. Use interface for capability contracts, abstract class for shared partial implementation.

**Q. SOLID + DRY.**
S: one reason to change (satellite vs processing vs change). O: extend without modifying (`gpu_compute_index` operations). L: subtypes substitutable. I: small interfaces. D: depend on abstractions (e.g., inject a storage client instead of hardcoding Drive). DRY: GeoWatch's `_detect_from_cached` and `_detect_from_raster` duplicate ~80 lines of delta/mask/severity/alert logic — refactor into a shared `_finalize_detection(deltas, ...)` method. Also `store_change` + `create_alert` duplicated across three paths.

**Q. `final` vs `finally` vs `finalize`.**
`final`: constant/variable cannot be reassigned, method cannot be overridden, class cannot be extended. `finally`: block always executes after try/catch (cleanup). `finalize()`: deprecated GC hook, never rely on it.

**Q. HashMap internals.**
Array of buckets, default capacity 16, load factor 0.75. `hash = h ^ (h >>> 16)` spreads bits; index = `(n-1) & hash`. Collisions chain in a linked list; in JDK 8 a bucket with ≥ 8 entries and table size ≥ 64 treeifies to a red-black tree (untreeify at 6). Resize doubles capacity when `size > capacity * loadFactor`, rehashing entries. `equals`/`hashCode` contract: equal objects must return equal hashes. Average O(1), worst O(n)/O(log n). Not thread-safe; `ConcurrentHashMap` uses CAS + per-bin synchronization, no null keys/values.

**Q. String immutability.**
Strings are immutable for security, caching (string pool), and safe sharing across threads; concatenation in loops creates garbage → use `StringBuilder` (not thread-safe) or `StringBuffer` (synchronized).

**Q. Java 8 features you know.**
Lambdas, functional interfaces, streams (`map/filter/reduce/collect/groupingBy`), `Optional`, `CompletableFuture` (`supplyAsync`, `thenApply`, `thenCompose`, `thenCombine`, `exceptionally`, `allOf`), default methods, new Date/Time API.

**Q. CompletableFuture vs Future.**
`Future.get()` blocks and has no chaining. `CompletableFuture` is composable and non-blocking: `supplyAsync` runs on ForkJoinPool/common pool; use a custom `Executor` for I/O. Handle errors with `exceptionally`/`handle`; combine with `thenCombine`/`allOf`.

**Q. Multithreading essentials.**
Thread lifecycle: NEW → RUNNABLE → BLOCKED/WAITING/TIMED_WAITING → TERMINATED. `synchronized` (intrinsic lock, mutual exclusion + visibility), `volatile` (visibility/ordering, not atomicity), `ReentrantLock` (tryLock, fairness), `AtomicInteger` (CAS), `ExecutorService` thread pools. Deadlock requires 4 conditions: mutual exclusion, hold-and-wait, no preemption, circular wait. Prevent with global lock ordering, timeouts/`tryLock`, fewer locks, or a single lock.

**Q. Thread vs process; concurrency vs parallelism.**
Process has its own address space; threads share heap and file descriptors. Concurrency is dealing with multiple tasks (interleaved); parallelism is executing simultaneously on multiple cores. Node is single-threaded event-loop concurrency; Python has the GIL so CPU parallelism needs processes/native code (NumPy/CuPy release the GIL).

**Q. Node.js event loop.**
Single-threaded JS execution with libuv; non-blocking I/O delegated to OS/thread pool; phases: timers → pending callbacks → poll → check → close. CPU-heavy work blocks all requests → use `worker_threads` or a separate service. That's why GeoWatch keeps heavy compute in Python services.

**Q. Python GIL and FastAPI.**
GIL allows one thread to execute Python bytecode at a time. I/O-bound concurrency works with async/await; CPU-bound work needs multiprocessing or native libraries. FastAPI uses async endpoints for I/O; synchronous `def` endpoints run in a threadpool. In GeoWatch, `async def` routes call synchronous `psycopg2` and CPU code, which blocks the loop — fix with `def`, `run_in_executor`, or asyncpg.

### Spring / Spring Boot
**Q. Spring Boot vs Node.js.**
Spring Boot: JVM, strong typing, mature enterprise ecosystem (Security, Data, Batch, Cloud), thread-per-request (virtual threads in Spring 6.1+/Boot 3.2+), great for transactional/CPU-heavy enterprise systems. Node: event-loop, excellent for I/O-heavy real-time services, smaller footprint, but CPU-bound work needs workers. I'd use Spring Boot for core HR/payroll services and keep Python for geospatial compute.

**Q. `@RestController` vs `@Controller`.**
`@RestController` = `@Controller` + `@ResponseBody`; methods return JSON directly. `@Controller` returns view names (Thymeleaf/JSP) unless annotated with `@ResponseBody`.

**Q. `@Transactional` — how does it work and when does it fail?**
Spring wraps the bean in an AOP proxy; the proxy opens a transaction before the method and commits/rolls back after. Default propagation REQUIRED; default rollback on `RuntimeException`/`Error` only (checked exceptions need `rollbackFor`). Pitfalls: self-invocation (`this.method()`) bypasses the proxy; non-public methods; calling from another thread; long transactions holding locks. GeoWatch equivalent: `store_change` + `create_alert` should be one DB transaction.

**Q. Spring Security + JWT.**
Filter chain: a custom `OncePerRequestFilter` extracts `Authorization: Bearer`, validates the JWT, builds an `Authentication` and sets it in `SecurityContextHolder`. Stateless session (`SessionCreationPolicy.STATELESS`); authorize via `authorizeHttpRequests` / `@PreAuthorize`.

**Q. DI / IoC.**
The container creates and injects dependencies; use constructor injection (immutable, testable). `@Component`, `@Service`, `@Repository`, `@Bean`. Benefits: loose coupling, easy mocking, lifecycle management.

### Auth & Security
**Q. JWT structure and lifecycle.**
`header.payload.signature`, base64url encoded. Header: `alg`, `typ`. Payload: `sub`, `iat`, `exp`, `role` (signed, not encrypted). Signature: HMAC-SHA256 with server secret or RSA/ECDSA. Login issues token → client sends `Authorization: Bearer` → server verifies signature + expiry. Stateless. Risks: payload readable (no secrets), revocation hard (use short TTL + refresh token + denylist), storage (HttpOnly/Secure/SameSite cookie beats localStorage for XSS).

**Q. Authentication vs authorization.**
Authentication = who you are (login, JWT verify). Authorization = what you can do (role check, resource ownership). GeoWatch does both: JWT verification + `user_id` scoping + `authorize(roles)`.

**Q. REST principles and idempotency.**
Client-server, stateless, cacheable, uniform interface, layered system. `GET/PUT/DELETE` idempotent; `POST` not (unless idempotency key). `PUT` full replace, `PATCH` partial. Status codes: 200/201/204, 400/401/403/404/409/422/429, 500/502/503. GeoWatch returns 409 on duplicate email, 401 invalid credentials, 502 proxy errors.

### DBMS
**Q. ACID with a real example.**
Atomicity: change + alert insert all-or-nothing. Consistency: FK constraints, CHECK/UNIQUE, PostGIS valid geometry. Isolation: concurrent detections shouldn't see partial writes; levels Read Committed (Postgres default), Repeatable Read, Serializable; anomalies dirty read, non-repeatable read, phantom read. Durability: WAL + fsync survives crash.

**Q. CAP.**
At most two of Consistency, Availability, Partition tolerance; partitions are unavoidable, so choose CP (Postgres, strong consistency) vs AP (Cassandra/Dynamo). GeoWatch is CP for metadata; blob storage is eventually consistent-ish.

**Q. SQL vs MongoDB.**
Relational: schema, joins, ACID, constraints, mature spatial (PostGIS). Document: flexible schema, horizontal scaling, denormalized reads, weaker multi-doc transactions. GeoWatch needs joins across users/regions/images/changes and spatial predicates → Postgres.

**Q. Indexing.**
B+ tree: balanced, all values in leaves, leaves linked for range scans; O(log n) lookup. Clustered index stores rows in index order (InnoDB PK); nonclustered stores row pointers; covering index answers the query from the index alone; composite index uses leftmost prefix. Tradeoffs: faster reads, slower writes, extra storage; low-selectivity columns are poor standalone indexes. GiST for geometry/range, GIN for JSONB/arrays/full-text. `EXPLAIN ANALYZE` to verify index usage.

**Q. Deadlocks (DB).**
Two transactions each hold a lock the other needs. Postgres detects and aborts one. Prevent: consistent access order, short transactions, proper indexes to avoid broad locks, retry with backoff.

**Q. Normalization.**
1NF atomic values; 2NF no partial dependency on composite key; 3NF no transitive dependency; BCNF every determinant is a candidate key. GeoWatch is mostly 3NF with deliberate JSONB (`metadata`, `details`, `weather_context`) for flexible semi-structured data — a denormalization tradeoff.

**Q. SQL practice (common PeopleStrong question).**
```sql
-- Each company's maximum employee salary
SELECT c.company_name, MAX(e.salary) AS max_salary
FROM employees e
JOIN companies c ON c.id = e.company_id
GROUP BY c.company_name;

-- Second highest salary
SELECT MAX(salary) FROM employees WHERE salary < (SELECT MAX(salary) FROM employees);

-- With window function (handles ties, per company)
SELECT company_id, employee_id, salary FROM (
  SELECT company_id, employee_id, salary,
         RANK() OVER (PARTITION BY company_id ORDER BY salary DESC) AS rnk
  FROM employees
) t WHERE rnk = 1;
```

### Microservices, Kafka, Redis
**Q. Monolith vs microservices.**
Monolith: simple, in-process calls, one deploy, one transaction; scales as a unit. Microservices: independent deploy/scale, fault isolation, tech fit; costs network latency, partial failure, observability, distributed transactions. GeoWatch splits by resource profile (GPU vs OAuth vs raster). Use a modular monolith until scale/team boundaries justify distribution.

**Q. Synchronous vs asynchronous communication.**
Sync HTTP/gRPC: caller waits, simple, good for user-facing reads, but cascading failures. Async queue/event: decoupled, buffered, retryable, good for long tasks (downloads, GPU compute, report generation) and fan-out. GeoWatch is sync; I'd add a queue for long jobs.

**Q. Resilience patterns.**
Timeout, retry with exponential backoff + jitter (only idempotent ops), circuit breaker (Resilience4j: closed → open → half-open), bulkhead (isolate pools), rate limiter, fallback, idempotency keys, saga/outbox for consistency. Gateway currently has timeouts and 502 mapping; missing breaker/retries.

**Q. Kafka (know it even though not in GeoWatch).**
Topic split into partitions; ordering guaranteed per partition only. Producer chooses partition by key hash or round-robin. Replication factor with leader/followers and ISR; leader election on broker failure. Consumer group: each partition assigned to one consumer in the group; offsets committed per group. Delivery: at-most-once (commit before), at-least-once (commit after; duplicates → idempotent consumer), exactly-once (idempotent producer + transactions + `read_committed`). Rebalances, consumer lag, retention. In GeoWatch I'd use Kafka for processing jobs, change-detection events, and alert fan-out.

**Q. Redis.**
In-memory key-value; data types: string, hash, list, set, sorted set, stream, bitmap, HyperLogLog. TTL/expiry. Eviction: `noeviction`, `allkeys-lru`, `volatile-lru`, `allkeys-lfu`, `volatile-ttl`. Patterns: cache-aside (read-through), write-through, write-behind; stampede (lock/early expiry), penetration (cache nulls/bloom), avalanche (TTL jitter). Consistency: invalidate on write + TTL; accept eventual consistency. Persistence: RDB snapshots, AOF. HA: replication + Sentinel/Cluster. Failure: fall back to DB, circuit breaker, local cache. Not in GeoWatch; I'd add it for caching stats/region state, rate limiting, and idempotency keys.

**Q. Monitoring.**
Metrics (RPS, error rate, p95/p99 latency, saturation — RED/USE), structured logs with correlation IDs, distributed traces (OpenTelemetry), health checks (liveness/readiness), dashboards (Prometheus/Grafana), alerts on SLOs. GeoWatch has `/health` and console logs; improvement: structured JSON logs, request IDs, Prometheus metrics.

### OS & Networking (quick)
- **Process vs thread:** separate address space vs shared heap; context switch cost; IPC.
- **Paging/virtual memory:** pages, page table, TLB, page fault, thrashing. tmpfs is RAM-backed filesystem — fast, volatile, counts against memory/cgroup (why GeoWatch caps tmpfs at 2/4/2 GB).
- **Mutex vs semaphore:** binary ownership vs counting permits; monitor/condition variable.
- **TCP vs UDP:** reliable ordered byte stream with handshake/congestion control vs connectionless datagrams.
- **HTTP/1.1 vs 2 vs 3:** keep-alive + head-of-line blocking vs multiplexed streams/HPACK vs QUIC over UDP (no TCP HOL).
- **HTTPS/TLS:** certificate verification + key exchange + symmetric encryption.
- **CORS:** browser-enforced cross-origin policy; preflight `OPTIONS`; gateway sets `Access-Control-Allow-Origin`.
- **Reverse proxy vs forward proxy:** reverse sits in front of servers (gateway); forward sits in front of clients.
- **Load balancer L4 vs L7:** transport vs application-aware routing.

---

## 5. DSA Questions Reported at PeopleStrong (approach + Java)

| Problem | Approach | Complexity |
|---|---|---|
| LRU Cache | HashMap + doubly linked list (or `LinkedHashMap` accessOrder) | O(1) per op |
| Sliding Window Maximum | Monotonic deque of indices | O(n) |
| 4Sum | Sort + two loops + two pointers, skip duplicates | O(n³) |
| Subarray Sum = K | Prefix sum + HashMap (count of prefix sums) | O(n) |
| Longest subarray sum K (positives) | Sliding window | O(n) |
| Add Binary Strings | Two pointers from end + carry | O(n) |
| Linked-list cycle entry | Floyd's tortoise-hare, reset one pointer | O(n), O(1) |
| LCA in BST | Walk down using BST ordering | O(h) |
| Number of Provinces | DFS on adjacency matrix / Union-Find | O(n²)/O(n α) |
| Minimum-sum subtree level | Postorder subtree sums + depth map | O(n) |
| Word Ladder II | BFS layers + DFS backtrack with parents | O(V+E) |
| Number to Words (20 digits) | Process 3-digit chunks with scales (string chunks, not long) | O(digits) |
| Valid Parentheses | Stack | O(n) |
| Unique Paths | 1D DP | O(mn), O(n) |
| Swap Nodes in k-Pairs | Dummy head, reverse k at a time | O(n) |
| Binary search ceiling | `lower_bound` variant | O(log n) |

**LRU Cache (manual, the version interviewers want):**
```java
class LRUCache {
    class Node { int k, v; Node prev, next; Node(int k, int v){ this.k=k; this.v=v; } }
    private final Map<Integer, Node> map = new HashMap<>();
    private final Node head = new Node(0,0), tail = new Node(0,0);
    private final int cap;

    public LRUCache(int capacity) {
        cap = capacity; head.next = tail; tail.prev = head;
    }
    public int get(int key) {
        if (!map.containsKey(key)) return -1;
        Node n = map.get(key);
        remove(n); addFirst(n);
        return n.v;
    }
    public void put(int key, int value) {
        if (map.containsKey(key)) {
            Node n = map.get(key); n.v = value;
            remove(n); addFirst(n);
        } else {
            if (map.size() == cap) {
                Node lru = tail.prev; remove(lru); map.remove(lru.k);
            }
            Node n = new Node(key, value);
            map.put(key, n); addFirst(n);
        }
    }
    private void remove(Node n) { n.prev.next = n.next; n.next.prev = n.prev; }
    private void addFirst(Node n) {
        n.next = head.next; n.prev = head;
        head.next.prev = n; head.next = n;
    }
}
```
Thread-safe version: `synchronized` methods or `ConcurrentHashMap` + lock (or `LinkedHashMap` with `removeEldestEntry`).

**Sliding Window Maximum:**
```java
int[] maxSlidingWindow(int[] nums, int k) {
    int n = nums.length;
    int[] res = new int[n - k + 1];
    Deque<Integer> dq = new ArrayDeque<>(); // indices, decreasing values
    for (int i = 0; i < n; i++) {
        while (!dq.isEmpty() && dq.peekFirst() <= i - k) dq.pollFirst();
        while (!dq.isEmpty() && nums[dq.peekLast()] <= nums[i]) dq.pollLast();
        dq.offerLast(i);
        if (i >= k - 1) res[i - k + 1] = nums[dq.peekFirst()];
    }
    return res;
}
```

**Subarray Sum Equals K:**
```java
int subarraySum(int[] nums, int k) {
    Map<Integer, Integer> count = new HashMap<>();
    count.put(0, 1);
    int sum = 0, ans = 0;
    for (int x : nums) {
        sum += x;
        ans += count.getOrDefault(sum - k, 0);
        count.merge(sum, 1, Integer::sum);
    }
    return ans;
}
```

**Floyd cycle entry:**
```java
ListNode detectCycle(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next; fast = fast.next.next;
        if (slow == fast) {
            slow = head;
            while (slow != fast) { slow = slow.next; fast = fast.next; }
            return slow;
        }
    }
    return null;
}
```

**LCA in BST:**
```java
TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
    while (root != null) {
        if (p.val < root.val && q.val < root.val) root = root.left;
        else if (p.val > root.val && q.val > root.val) root = root.right;
        else return root;
    }
    return null;
}
```

**Add binary strings:**
```java
String addBinary(String a, String b) {
    int i = a.length() - 1, j = b.length() - 1, carry = 0;
    StringBuilder sb = new StringBuilder();
    while (i >= 0 || j >= 0 || carry > 0) {
        int sum = carry;
        if (i >= 0) sum += a.charAt(i--) - '0';
        if (j >= 0) sum += b.charAt(j--) - '0';
        sb.append(sum % 2);
        carry = sum / 2;
    }
    return sb.reverse().toString();
}
```

**4Sum sketch:** sort; for `i` and `j` (with duplicate skipping), use `l=j+1, r=n-1`; adjust sum; skip duplicates; long overflow-safe sums.

**Word Ladder II sketch:** BFS from `beginWord` to compute minimum distance per word and parent lists; DFS from `endWord` back through parents; collect all shortest paths. Or bidirectional BFS for optimization.

**Number to Words sketch:** map 0–19 and tens; helper `chunkToWords(int)` for <1000; split the number string into 3-digit groups from right; scale names `""`, thousand, million, billion, trillion, quadrillion, quintillion (20 digits needs string chunks, not `long`).

**Minimum-sum subtree level:** postorder DFS returns subtree sum; maintain `Map<Integer, Long> levelSum` and `Map<Integer, Long> levelCount` keyed by depth; at the end pick the depth with minimum `levelSum` (or minimum average if that's the variant). O(n) time, O(n) space.

---

## 6. LLD / HLD (PeopleStrong asks these)

### A. Design a Rate Limiter
- **Algorithms:** fixed window (simple, boundary bursts), sliding window log (accurate, memory heavy), sliding window counter (approximate), token bucket (burst allowance, refill rate), leaky bucket (smooth output).
- **GeoWatch current:** `express-rate-limit` in-memory fixed window, 100 req/min/IP on `/api/*` (`server.js:40-46`). Limitation: per-instance memory, doesn't cover proxied paths, resets on restart.
- **Distributed design:** Redis + Lua script for atomic token bucket; key `rl:{tenant}:{user}:{route}`; return 429 with `Retry-After` and `X-RateLimit-*` headers; per-tenant quotas; fail-open vs fail-closed policy.
- **LLD classes:** `RateLimiter` interface (`allow(key)`), `TokenBucket`, `RateLimitConfig`, `RateLimitStore` (Redis/in-memory), `RateLimitFilter` (servlet filter). Concurrency: atomic Lua/CAS; cleanup of expired keys via TTL.

### B. Design LRU Cache (LLD)
Covered in DSA; for design: `Cache<K,V>` interface, `get/put`, eviction policy strategy (LRU/LFU), capacity, thread safety (lock striping or `synchronized`), TTL support, metrics (hits/misses), and how Redis implements it with `maxmemory-policy allkeys-lru`. Discuss O(1) via hash map + doubly linked list.

### C. Design BookMyShow
- **Entities:** User, Movie, Theatre, Screen, Show, Seat, Booking, Payment, ShowSeat.
- **Flow:** browse → select show/seats → lock seats → pay → confirm; release lock on timeout.
- **Concurrency:** two users must not book the same seat. Use DB row lock / `SELECT ... FOR UPDATE`, unique constraint on `(show_id, seat_id)`, or Redis distributed lock / seat-hold with TTL. Prefer DB transaction + unique constraint for correctness; Redis for fast temporary holds.
- **Schema:** `shows(id, movie_id, screen_id, start_time)`, `show_seats(show_id, seat_id, status, booking_id, version)`, `bookings(id, user_id, show_id, status, amount, idempotency_key)`.
- **Payment:** idempotency key, state machine PENDING → CONFIRMED/FAILED, outbox/event for notifications, retry reconciliation.
- **Scaling:** read replicas for browsing, cache movie/show listings, shard by city, queue for notifications. Discuss lock expiry (zombie locks) and payment callback duplication.

### D. Design Log Ingester / Kafka Pipeline
- Ingest HTTP/gRPC → validate → buffer (Kafka topic, partitioned by service or tenant) → consumer workers batch-write to ClickHouse/Elasticsearch/S3 → query API.
- Kafka: partitions for parallelism, key for ordering, consumer groups, offsets committed after batch write, idempotent writes, DLQ for poison messages, backpressure (bounded queues, lag monitoring), retention.
- Reliability: at-least-once + idempotent sink (dedupe by event ID), schema registry/versioning, retries with backoff, dead-letter, replay from offsets.
- Map to GeoWatch: replace sync processing with `processing-jobs` topic, GPU workers consume, status in DB, alerts emitted to `alerts` topic.

### E. Design Multi-tenant HR SaaS (PeopleStrong-specific)
- **Tenant isolation models:** shared DB + `tenant_id` on every row (cheapest, needs strict query enforcement/RLS), schema-per-tenant (medium), DB-per-tenant (strongest, costly). Recommend shared DB + Postgres Row-Level Security + tenant-aware connection context for SMB scale; DB-per-tenant for large enterprises/compliance.
- **Auth/RBAC:** SSO/SAML/OIDC, roles (employee, manager, HR admin), attribute-based checks, JWT with tenant claim, short-lived tokens + refresh, audit logs.
- **PII:** encrypt at rest (KMS) and column-level for sensitive fields; mask in logs; data residency (India/EU); retention policies; consent.
- **Payroll batch processing:** idempotent batch jobs keyed by `(tenant_id, pay_period)`, queue + workers, checkpointing, retries, reconciliation, immutable ledger/audit trail, no partial commits (transaction per employee or compensating saga), dry-run, approval workflow.
- **Integrations:** webhook + outbox pattern for ERP sync, retries, dedupe, rate limits, idempotency keys.
- **Scale/availability:** stateless services, read replicas, caching, partitioning by tenant, feature flags, blue-green deploys, observability, per-tenant rate limits.
- **Why PeopleStrong cares:** millions of employees, 10x traffic spikes, multi-cloud across Asia, strict tenant isolation and payroll correctness.

---

## 7. Behavioral & Scenario Questions

**Q. A mandatory 7-day change arrives Thursday for a Monday release. What do you do?**
Assess impact and risk first; break down what's truly mandatory vs nice-to-have; communicate immediately with the PM/tech lead with options (ship partial behind a feature flag, extend timeline, add rollback plan, increase testing scope); prioritize by user impact and risk; if it must ship, do a phased rollout with monitoring and a clear rollback path; document the tradeoff. Never silently commit to an impossible deadline.

**Q. Tell me about a difficult bug.**
Use STAR with a GeoWatch example: 460 MB array compression caused `invalid memory alloc request size` on the constrained container. Diagnosed memory amplification of zstd level 3; implemented streaming compression with small chunks and level 1, plus preallocated streaming decompression; verified bounded memory and ~10× compression. Lesson: memory limits are part of the design, not an afterthought.

**Q. How do you handle disagreement with a teammate?**
Focus on data and user impact, prototype/benchmark alternatives, align on evaluation criteria, escalate only if blocked, commit to the team decision.

**Q. Why PeopleStrong?**
HR tech at scale: multi-tenant SaaS, payroll correctness, integrations, high traffic across Asia — exactly where my interests in distributed systems, databases, and fault tolerance fit. I want to work on systems where correctness and isolation matter, and grow into Java/Spring microservices at scale.

**Q. Questions to ask them:**
- What does the team's service architecture look like (Java/Spring Boot, Kafka, Redis)?
- How do you handle tenant isolation and payroll batch correctness?
- What does the on-call/observability setup look like?
- How are code reviews and testing done?
- What does a new SDE's first 90 days look like?

---

## 8. One-Page Revision Cheat Sheet

**GeoWatch facts:**
- Gateway: Express, 3001, JWT + 100/min on `/api/*`, proxies before `express.json()`, 600s timeouts.
- Services: satellite 8001, processing 8002 (GPU), change 8003, RAG 8004 (stub), report 8005 (stub), Qdrant 6333.
- DB: Neon Postgres + PostGIS, 10 tables, `computed_indices` zstd float32, `UNIQUE(image_id, index_name)`, GiST + GIN indexes.
- Formulas: NDVI (B08−B04)/(B08+B04), NDWI (B03−B08)/(B03+B08), NDBI (B08−B11)/(B08+B11).
- Severity: weights 0.40/0.35/0.25, ×100/50, cap 100; labels ≤25 LOW, ≤50 MEDIUM, ≤75 HIGH, else CRITICAL; weather adds points for drought/low rain/heat.
- Storage: Drive 15 GB only, tmpfs 2/4/2 GB, delete ZIP after 3-index cache, audit metadata.
- GPU: CuPy, VRAM check, CPU fallback, chunked 2048 colormap, `free_gpu()`.
- Change detection: cached arrays → ZIP raster → stats; morphology open(2)/close(3), remove <50 px, threshold 0.2.

**Top 10 gaps to mention proactively:**
1. No tests. 2. Sync long-running compute (no queue). 3. Auth missing on `/change` and `/weather` proxies. 4. Rate limit only on `/api/*`. 5. No retries/circuit breaker. 6. Change+alert not transactional. 7. No observability/tracing. 8. JWT in localStorage, no refresh/revocation. 9. RAG/report are stubs. 10. Drive not production-grade blob storage.

**Must-know answers:** LRU O(1) design, sliding window max monotonic deque, subarray sum prefix hashmap, HashMap internals, ACID, indexes, JWT, `@Transactional`, microservices tradeoffs, Kafka partitions/consumer groups/offsets, Redis eviction/cache patterns, rate limiter algorithms, BookMyShow seat locking, multi-tenant isolation.

---

See also: `INTERVIEW_QUESTIONS.md` (155 Q&A) and `GeoWatch_Interview_MCQs.json` (100 MCQs) for deeper project drilling.
