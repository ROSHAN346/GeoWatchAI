# GeoWatch AI - Design System v3.1

> Last updated: 2026-07-17 (Phase 5+ map: Eye-icon metadata drawer, multi-layer overlays, workflow chips)

## Design Philosophy
Map-first architecture with floating glassmorphism widgets. Deep dark backgrounds with cyan/emerald gradient accents. Data-dense real-time dashboard inspired by aviation/monitoring systems.

Phase 5+ additions:
- Per-row metadata drawer (Eye/EyeOff toggle) on every satellite image row.
- Workflow chips: `⚡ Analyzed · just now · -1.2 GB` (emerald, computed), `✓ Downloaded · <size>` (amber, downloaded only), `in DB` (cyan, every DB row).
- Multi-layer map: NDVI/NDWI/NDBI stacked as semi-transparent `<ImageOverlay>` instances, sidebar toggles now multi-select.

---

## Color System

### Backgrounds
| Token | Value | Usage |
|-------|-------|-------|
| `--bg-deepest` | `#030712` | App background |
| `--bg-deep` | `#0a0f1e` | Sidebar, panels |
| `--bg-card` | `rgba(15, 23, 42, 0.7)` | Floating widgets |
| `--bg-card-hover` | `rgba(15, 23, 42, 0.85)` | Widget hover state |
| `--bg-overlay` | `rgba(0, 0, 0, 0.6)` | Map overlays |

### Primary Palette
| Token | Hex | Usage |
|-------|-----|-------|
| `--cyan` | `#06b6d4` | Primary actions, links |
| `--emerald` | `#10b981` | Success, vegetation, positive |
| `--teal` | `#14b8a6` | Secondary actions |
| `--sky` | `#0ea5e9` | Water, info |

### Accent Colors
| Token | Hex | Usage |
|-------|-----|-------|
| `--violet` | `#8b5cf6` | Urban, premium features |
| `--amber` | `#f59e0b` | Warnings, medium alerts |
| `--rose` | `#f43f5e` | Critical alerts, destructive |
| `--lime` | `#84cc16` | Vegetation health |

### Gradient Presets
```
primary-gradient: linear-gradient(135deg, #06b6d4, #10b981)
accent-gradient: linear-gradient(135deg, #8b5cf6, #06b6d4)
alert-gradient: linear-gradient(135deg, #f59e0b, #f43f5e)
surface-gradient: linear-gradient(180deg, rgba(6,182,212,0.1), transparent)
```

---

## Typography

### Scale
| Class | Size | Weight | Usage |
|-------|------|--------|-------|
| `text-display` | 2rem (32px) | 700 | Page titles |
| `text-heading` | 1.5rem (24px) | 600 | Section headers |
| `text-subheading` | 1.125rem (18px) | 600 | Card titles |
| `text-body` | 0.875rem (14px) | 400 | Body text |
| `text-caption` | 0.75rem (12px) | 400 | Labels, timestamps |
| `text-micro` | 0.625rem (10px) | 500 | Badges, tags |

### Font
- Primary: `Inter` (system fallback: `-apple-system, BlinkMacSystemFont, sans-serif`)
- Monospace: `JetBrains Mono` (for data values)

---

## Spacing Grid
Base unit: 4px

| Token | Value | Usage |
|-------|-------|-------|
| `space-1` | 4px | Tight gaps |
| `space-2` | 8px | Widget padding |
| `space-3` | 12px | Card padding |
| `space-4` | 16px | Section gaps |
| `space-6` | 24px | Page padding |
| `space-8` | 32px | Major sections |

---

## Border & Radius

| Token | Value | Usage |
|-------|-------|-------|
| `radius-sm` | 6px | Badges, small elements |
| `radius-md` | 10px | Cards, inputs |
| `radius-lg` | 16px | Large cards, modals |
| `radius-xl` | 24px | Pill shapes |
| `radius-full` | 9999px | Circles |
| `border-subtle` | `1px solid rgba(255,255,255,0.06)` | Default borders |
| `border-glow` | `1px solid rgba(6,182,212,0.3)` | Active/focused borders |

---

## Effects

### Glassmorphism
```css
.widget-glass {
  background: rgba(15, 23, 42, 0.7);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 16px;
}
```

### Glow Effects
```css
.glow-cyan { box-shadow: 0 0 20px rgba(6, 182, 212, 0.15); }
.glow-emerald { box-shadow: 0 0 20px rgba(16, 185, 129, 0.15); }
.glow-violet { box-shadow: 0 0 20px rgba(139, 92, 246, 0.15); }
.glow-rose { box-shadow: 0 0 20px rgba(244, 63, 94, 0.15); }
```

### Gradient Border
```css
.gradient-border {
  position: relative;
  background: rgba(15, 23, 42, 0.7);
  border-radius: 16px;
}
.gradient-border::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 16px;
  padding: 1px;
  background: linear-gradient(135deg, rgba(6,182,212,0.3), rgba(16,185,129,0.1));
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
}
```

### Shadows
```css
.shadow-widget: 0 4px 24px rgba(0, 0, 0, 0.4);
.shadow-elevated: 0 8px 32px rgba(0, 0, 0, 0.6);
.shadow-glow-sm: 0 0 10px rgba(6, 182, 212, 0.1);
.shadow-glow-md: 0 0 20px rgba(6, 182, 212, 0.15);
.shadow-glow-lg: 0 0 40px rgba(6, 182, 212, 0.2);
```

---

## Component Patterns

### Floating Widget
- Position: absolute/fixed over map
- Glass background with subtle gradient border
- Header with icon + title + action button
- Content area with padding
- Optional footer with link

### Sidebar
- Fixed left, 64px collapsed / 260px expanded
- Deep dark background with subtle border
- Sections: MONITORING, ANALYSIS, SYSTEM
- Active item: cyan gradient background + left border
- Bottom: user info + collapse button

### Navbar
- Fixed top, height 56px
- Glass background with bottom border
- Left: hamburger (mobile) + search
- Center: region selector dropdown
- Right: notification bell + alert badge + user avatar

### Stat Card
- Gradient border on hover
- Icon with glow background
- Large value with animated counter
- Small label text
- Optional trend arrow (up/down) with percentage

### Map Overlay Widget
- Anchored to map corners (top-left, top-right, bottom-left, bottom-right)
- Max-width: 320px
- Glass background
- Draggable (optional)
- Close/minimize button

### Satellite Row Metadata Drawer (Phase 5+)
- Trigger: cyan Eye icon on the left edge of every row, toggles `Eye`/`EyeOff`
- Container: inline below row, `border-t border-white/5`
- Layout: 2-column grid (Source/Resolution, Bands/Product, Storage/Size, Drive ID link, Cleanup status, Computed count)
- Storage icon variants: green `HardDrive` (Drive alive), amber `CloudOff` (Drive deleted), muted `Database` (PostgreSQL only)
- Computed indicator: emerald `CheckCircle2` plus `last_computed_at`

### Workflow Chip (Phase 5+)
- Surface: emerald `⚡ Analyzed · <rel_time> · -<freed>` (computed)
- Surface: amber `✓ Downloaded · <size>` (downloaded only)
- Surface: cyan text `Database · in DB` (every fetched row)
- Tooltip: full audit text on hover

### Multi-Layer Overlay Stack (Phase 5+)
- Order (z-index): NDWI z=50 → NDVI z=60 → NDBI z=70 (each semi-transparent)
- Default opacity: 0.55; user can hide/show independently
- Cache-buster: `?t={Date.now()}` on full_png URL so toggles re-render

---

## Animations

### Transitions
| Name | Duration | Easing | Usage |
|------|----------|--------|-------|
| `transition-fast` | 150ms | ease-out | Hover states |
| `transition-normal` | 250ms | ease-out | Panel open/close |
| `transition-slow` | 400ms | ease-in-out | Page transitions |

### Keyframes
```css
@keyframes pulse-glow {
  0%, 100% { box-shadow: 0 0 8px rgba(6, 182, 212, 0.4); }
  50% { box-shadow: 0 0 20px rgba(6, 182, 212, 0.8); }
}

@keyframes fade-in-up {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes slide-in-right {
  from { opacity: 0; transform: translateX(20px); }
  to { opacity: 1; transform: translateX(0); }
}

@keyframes spin-slow {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes radar-sweep {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
```

---

## Layout Structure

### Map-First Dashboard
```
+--sidebar (fixed, z-40)--+--main area (relative)--+
|                          |                          |
|  Logo                    |  Navbar (fixed, z-30)    |
|  -----                   |  ----------------------  |
|  MONITORING              |                          |
|    Dashboard             |  +--map (full viewport)--+
|    Map View              |  |                        |
|    Regions               |  |  [TL widget] [TR widget]|
|  -----                   |  |                        |
|  ANALYSIS                |  |  [BL widget] [BR widget]|
|    Reports               |  |                        |
|    Change Detection      |  +------------------------+
|    Timeline              |                          |
|  -----                   |                          |
|  SYSTEM                  |                          |
|    Alerts                |                          |
|    Settings              |                          |
|  -----                   |                          |
|  [User Info]             |                          |
+--------------------------+--------------------------+
```

### Widget Anchoring
- Top-Left: Region selector, Weather
- Top-Right: World clocks, Notifications
- Bottom-Left: Recent alerts, News feed
- Bottom-Right: Mini stats, Quick actions

---

## Responsive Breakpoints

| Breakpoint | Width | Behavior |
|------------|-------|----------|
| `sm` | 640px | Mobile: sidebar drawer, stacked widgets |
| `md` | 768px | Tablet: sidebar collapses, 2-column widgets |
| `lg` | 1024px | Desktop: full sidebar, floating widgets |
| `xl` | 1280px | Wide: more widget space |
| `2xl` | 1536px | Ultra-wide: additional widgets visible |

---

## Iconography
- Library: `lucide-react`
- Default size: 20px (sidebar), 16px (inline), 24px (headers)
- Color: inherit from parent text color
- Stroke width: 1.5px (default)

### Icons used in Map row (Phase 5+)
| Icon | Use |
|---|---|
| `Eye` / `EyeOff` | Row metadata drawer toggle (cyan) |
| `Download` | Download Copernicus ZIP button |
| `Zap` | Analyzed / instant cache hit |
| `Package` | Downloaded only |
| `Database` | In DB only |
| `HardDrive` | Stored in Google Drive |
| `CloudOff` | Drive file deleted |
| `CheckCircle2` | Computed (3+ indices cached) |
| `Link` (alias `LinkIcon`) | "Open ↗" link to Drive |

---

## Accessibility
- Minimum touch target: 44x44px
- Focus ring: 2px solid cyan with 2px offset
- Contrast ratio: minimum 4.5:1 for text
- Reduced motion: disable animations with `prefers-reduced-motion`
