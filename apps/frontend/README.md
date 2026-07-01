# GeoWatch AI Frontend

A Next.js-based frontend for the GeoWatch AI geospatial monitoring platform.

## Tech Stack

- **Framework**: Next.js 15
- **Styling**: Tailwind CSS
- **Components**: Shadcn/UI style
- **Maps**: Leaflet + React-Leaflet
- **Charts**: Recharts
- **Icons**: Lucide React

## Getting Started

### Prerequisites

- Node.js 20+
- npm or yarn

### Installation

```bash
cd apps/frontend
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

```bash
npm run build
```

## Project Structure

```
src/
├── app/
│   ├── dashboard/     # Dashboard page
│   ├── map/          # Map view page
│   ├── reports/      # Reports page
│   ├── alerts/       # Alerts page
│   ├── settings/     # Settings page
│   ├── layout.tsx    # Root layout
│   ├── page.tsx      # Home page (redirects to dashboard)
│   └── globals.css   # Global styles
├── components/
│   ├── Sidebar.tsx   # Navigation sidebar
│   ├── Navbar.tsx    # Top navigation bar
│   ├── StatCard.tsx  # Statistics card
│   ├── AlertCard.tsx # Alert notification card
│   ├── ReportCard.tsx# Report preview card
│   ├── Badge.tsx     # Status badge
│   ├── Charts.tsx    # Chart components
│   ├── MapView.tsx   # Leaflet map wrapper
│   └── TimelineSlider.tsx # Date range slider
└── lib/
    ├── utils.ts      # Utility functions
    ├── types.ts      # TypeScript types
    └── api.ts        # API client
```

## Pages

- `/dashboard` - Overview with stats, charts, and recent alerts
- `/map` - Interactive map with layers and filters
- `/reports` - List of generated environmental reports
- `/alerts` - Alert center with severity filters
- `/settings` - User profile and configuration

## Environment Variables

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

## Customization

### Theme

Edit `src/app/globals.css` to customize the color theme.

### Components

All components are in `src/components/` and can be modified directly.

### API Integration

Update `src/lib/api.ts` to connect to your backend services.