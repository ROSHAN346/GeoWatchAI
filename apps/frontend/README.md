# GeoWatch AI Frontend

A Next.js-based frontend for the GeoWatch AI geospatial monitoring platform.

> Last updated: 2026-07-17 (multi-layer Leaflet view + per-row metadata drawer + `/process/state`/`/process/full_png` consumption)

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Styling**: Tailwind CSS
- **Maps**: Leaflet + React-Leaflet (now supports `overlays?: MapOverlay[]` multi-layer)
- **Charts**: Recharts
- **Icons**: Lucide React (Eye, EyeOff, Database, HardDrive, CloudOff, CheckCircle2, Zap, Package, …)
- **API**: `fetch` against Express Gateway on `:3001` (with `Authorization: Bearer <jwt>`)

## Getting Started

### Prerequisites

- Node.js 20+
- npm or yarn

### Quick development

```bash
cd apps/frontend
npm install
npm run dev
```

Open <http://localhost:3000>.

### Build

```bash
npm run build
```

## Project Structure

```
src/
├── app/
│   ├── dashboard/          # Stats + charts + alerts + recent changes
│   ├── map/                # Satellite list + processing + multi-layer overlay + change detection
│   ├── reports/            # List of generated environmental reports
│   ├── alerts/             # Alerts center
│   ├── settings/           # Profile + password + regions
│   ├── login/              # JWT auth
│   ├── layout.tsx
│   ├── page.tsx            # Home redirect
│   └── globals.css
├── components/
│   ├── DashboardLayout.tsx
│   ├── Sidebar.tsx
│   ├── Navbar.tsx
│   ├── StatCard.tsx
│   ├── AlertCard.tsx
│   ├── ReportCard.tsx
│   ├── Badge.tsx
│   ├── Charts.tsx
│   ├── TrendLineChart.tsx
│   ├── MapView.tsx         # Leaflet + multi-overlay support
│   ├── TimelineSlider.tsx
│   ├── WeatherWidget.tsx
│   ├── Toast.tsx
│   └── Providers.tsx
└── lib/
    ├── utils.ts            # formatBytes, formatRelativeTime, formatTimestamp, cn
    ├── types.ts
    └── api.ts              # Includes processing.state(imageId), processing.fullPng(...)
```

## Pages

- `/dashboard` — Stats, charts, recent alerts, recent changes
- `/map` — Satellite image list (with workflow chips + eye-icon metadata drawer), `ImageView` with multi-overlay NDVI+NDWI+NDBI, change detection modal
- `/reports` — Environmental reports with search + severity filters
- `/alerts` — Mark read / mark-all / delete / severity filters
- `/settings` — Profile, password, regions

## Map View Highlights (Phase 5+)

- **Per-row metadata drawer** — every satellite image row has an Eye-icon button that toggles an inline metadata drawer (source, resolution, bands, product, storage, drive ID link, cleanup status, computed count). Addresses *"if already present in DB, show direct view options"*.
- **Workflow chips** — `⚡ Analyzed · just now · -1.2 GB` (computed), `✓ Downloaded · <size>` (downloaded only), `in DB` (any fetched row).
- **Multi-layer Leaflet overlay** — After clicking View, all three (NDVI + NDWI + NDBI) stack as semi-transparent `<ImageOverlay>` instances. Sidebar toggles multi-select (changed from radio in Phase 5+).
- **State response caching** — `imageStates: Record<string, ImageProcessState>` populated once per region via `api.processing.state(id)`. Each row UI decision (Download / Process / View + chips) drives off this.
- **Optimized list rendering** — Dev server hot reload picks up changes; no rebuild required.

## New API Methods (Phase 5+)

`apps/frontend/src/lib/api.ts` exports:

```ts
processing.cached(imageId): Promise<boolean>
processing.cachedIndex(imageId, indexName): Promise<boolean>
processing.state(imageId): Promise<ImageProcessState>   // NEW
processing.fullPng(imageId, indexName): Promise<Blob>  // NEW (rarely used directly; MapView URL-streames)
```

`ImageProcessState` is exported from the same file.

## Environment Variables

Copy `.env.example` to `.env.local` and fill in:

```bash
cp .env.example .env.local
```

Required:

```
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_CARTO_API_KEY=your-carto-api-key
```

`NEXT_PUBLIC_CARTO_API_KEY` is the free CARTO Basemaps key from
https://carto.com/basemaps/apikey. CARTO raster tiles return an "API KEY
REQUIRED" placeholder without it. Because the variable is `NEXT_PUBLIC_`, it is
inlined at build time — set it in Vercel's environment variables and redeploy
after changing it.

`NEXT_PUBLIC_AUTH_DISABLED` defaults to `true`: the app runs with a local guest
user and does not require the auth backend. Set it to `false` to re-enable
login/registration (also in Vercel's environment variables, then redeploy).

## Customization

- Edit `src/app/globals.css` for theme/tailwind tweaks.
- Components live in `src/components/` for direct edits.
- API consumption is in `src/lib/api.ts`; add new methods next to legacy CRUD by service.
