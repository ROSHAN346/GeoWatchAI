"use client";

import { useState, useEffect, useRef, useCallback, Fragment } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polygon, CircleMarker, ImageOverlay, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils";
import { Layers, Maximize2, Minimize2, Navigation, Plus, Minus } from "lucide-react";
import L from "leaflet";

const regionColors = ["#10b981", "#06b6d4", "#8b5cf6", "#f59e0b", "#f43f5e", "#06b6d4"];

export interface MapOverlay {
  url: string;
  bounds: {
    left: number;
    bottom: number;
    right: number;
    top: number;
  };
  opacity?: number;
  zIndex?: number;
  name?: string;
}

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  regions?: any[];
  className?: string;
  overlay?: MapOverlay | null;
  /**
   * Multiple overlay layers stacked at once (e.g. NDVI + NDWI + NDBI for the
   * same scene). When provided, takes precedence over `overlay`.
   */
  overlays?: MapOverlay[];
}

const defaultCenter: [number, number] = [22.5, 79.0];

const CARTO_API_KEY = process.env.NEXT_PUBLIC_CARTO_API_KEY ?? "";

const tileLayers = [
  {
    name: "Dark",
    url: `https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${CARTO_API_KEY}`,
    attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
  },
  {
    name: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
  },
  {
    name: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "Map data: &copy; OpenStreetMap contributors",
  },
];

const markerIcon = L.divIcon({
  className: "custom-marker",
  html: `<div style="width:14px;height:14px;background:linear-gradient(135deg,#06b6d4,#10b981);border:2px solid rgba(255,255,255,0.9);border-radius:50%;box-shadow:0 0 12px rgba(6,182,212,0.5),0 0 24px rgba(6,182,212,0.2)"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

function FitBoundsOnOverlay({
  overlays,
  overlayRef,
}: {
  overlays: MapOverlay[];
  overlayRef: React.MutableRefObject<string | null>;
}) {
  const map = useMap();

  useEffect(() => {
    if (!overlays.length) return;
    const first = overlays[0];
    if (!first?.bounds) return;
    const boundsKey = overlays
      .map(
        (o) =>
          `${o.bounds?.left ?? 0}-${o.bounds?.bottom ?? 0}-${o.bounds?.right ?? 0}-${o.bounds?.top ?? 0}`
      )
      .join("|");
    if (overlayRef.current !== boundsKey) {
      overlayRef.current = boundsKey;
      const bounds = L.latLngBounds(
        [first.bounds.bottom, first.bounds.left],
        [first.bounds.top, first.bounds.right]
      );
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 });
    }
  }, [overlays, map, overlayRef]);

  return null;
}

function RecenterControl({
  center,
  zoom,
  trigger,
}: {
  center: [number, number];
  zoom: number;
  trigger: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (trigger === 0) return;
    map.setView(center, zoom);
  }, [trigger, map, center, zoom]);
  return null;
}

/**
 * Leaflet doesn't auto-detect CSS size changes (e.g. toggling a
 * `fixed inset-0` fullscreen class). When the container resizes we
 * must call `map.invalidateSize()` so the tile grid recomputes —
 * otherwise fullscreen shows gray edges and the dashboard shows
 * half-drawn tiles.
 */
function MapResizeHandler({ fullscreen }: { fullscreen: boolean }) {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 250);
    return () => clearTimeout(t);
  }, [fullscreen, map]);
  return null;
}

/** Reports the live map center (after pan/zoom) back to the parent
 *  so the coordinates readout stays accurate instead of freezing on
 *  the initial `center` prop. */
function LiveCoords({
  onCenter,
}: {
  onCenter: (c: [number, number]) => void;
}) {
  const map = useMap();
  useEffect(() => {
    const handler = () => {
      const c = map.getCenter();
      onCenter([c.lat, c.lng]);
    };
    map.on("moveend", handler);
    handler();
    return () => {
      map.off("moveend", handler);
    };
  }, [map, onCenter]);
  return null;
}

/** Effect-only zoom control. The parent flips `trigger` and the
 *  component calls `map.zoomIn()/zoomOut()` inside the map context. */
function ZoomControl({
  trigger,
  direction,
}: {
  trigger: number;
  direction: "in" | "out";
}) {
  const map = useMap();
  useEffect(() => {
    if (trigger === 0) return;
    if (direction === "in") map.zoomIn();
    else map.zoomOut();
  }, [trigger, map, direction]);
  return null;
}

function OverlayLayers({
  overlays,
}: {
  overlays: MapOverlay[];
}) {
  const sorted = [...overlays].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );
  return (
    <>
      {sorted.map((o, i) =>
        o.url && o.bounds ? (
          <ImageOverlay
            key={`${o.name ?? "overlay"}-${i}`}
            url={o.url}
            bounds={[
              [o.bounds.bottom, o.bounds.left],
              [o.bounds.top, o.bounds.right],
            ]}
            opacity={o.opacity ?? 0.6}
            zIndex={o.zIndex ?? 50 + i}
          />
        ) : null
      )}
    </>
  );
}

export function MapView({
  center = defaultCenter,
  zoom = 5,
  regions = [],
  className,
  overlay = null,
  overlays,
}: MapViewProps) {
  const [activeLayer, setActiveLayer] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [zoomTrigger, setZoomTrigger] = useState(0);
  const [zoomDir, setZoomDir] = useState<"in" | "out">("in");
  const [liveCenter, setLiveCenter] = useState<[number, number]>(center);
  const overlayRef = useRef<string | null>(null);

  const handleCenter = useCallback((c: [number, number]) => {
    setLiveCenter(c);
  }, []);

  const doZoom = (dir: "in" | "out") => {
    setZoomDir(dir);
    setZoomTrigger((t) => t + 1);
  };

  // Prefer the multi-overlay array; fall back to single overlay for back-compat.
  const effectiveOverlays: MapOverlay[] =
    overlays && overlays.length > 0
      ? overlays
      : overlay
      ? [overlay]
      : [];

  return (
    <div
      className={cn(
        "relative w-full h-full rounded-xl overflow-hidden",
        isFullscreen && "fixed inset-0 z-50 rounded-none",
        className
      )}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        className="w-full h-full"
        style={{ background: "#030712" }}
        zoomControl={false}
      >
        <FitBoundsOnOverlay overlays={effectiveOverlays} overlayRef={overlayRef} />
        <RecenterControl
          center={center}
          zoom={zoom}
          trigger={recenterTrigger}
        />
        <MapResizeHandler fullscreen={isFullscreen} />
        <LiveCoords onCenter={handleCenter} />
        <ZoomControl trigger={zoomTrigger} direction={zoomDir} />

        <TileLayer
          url={tileLayers[activeLayer].url}
          attribution={tileLayers[activeLayer].attribution}
        />

        <OverlayLayers overlays={effectiveOverlays} />

        {/* Radar overlay circles */}
        <CircleMarker
          center={center}
          radius={120}
          pathOptions={{
            color: "rgba(6, 182, 212, 0.08)",
            fillColor: "rgba(6, 182, 212, 0.02)",
            fillOpacity: 0.3,
            weight: 1,
          }}
        />
        <CircleMarker
          center={center}
          radius={200}
          pathOptions={{
            color: "rgba(6, 182, 212, 0.05)",
            fillColor: "transparent",
            fillOpacity: 0,
            weight: 1,
            dashArray: "8 4",
          }}
        />

        {regions.map((region: any, i: number) => {
          const color = regionColors[i % regionColors.length];
          return (
            <Fragment key={region.id}>
              {region.geometry && region.geometry.coordinates && (
                <Polygon
                  positions={
                    region.geometry.type === "Polygon"
                      ? region.geometry.coordinates[0].map(
                          (c: number[]) => [c[1], c[0]] as [number, number]
                        )
                      : []
                  }
                  pathOptions={{
                    color,
                    fillColor: color,
                    fillOpacity: 0.12,
                    weight: 2,
                    dashArray: region.status === "monitoring" ? "6 4" : undefined,
                  }}
                >
                  <Popup>
                    <div className="p-1">
                      <h3 className="font-medium text-sm">{region.name}</h3>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {region.area ? `${Number(region.area).toLocaleString()} km²` : "Area not set"}
                      </p>
                    </div>
                  </Popup>
                </Polygon>
              )}
              <Marker
                position={[region.lat, region.lng]}
                icon={markerIcon}
              >
                <Popup>
                  <div className="p-1">
                    <h3 className="font-medium text-sm">{region.name}</h3>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {region.area ? `${Number(region.area).toLocaleString()} km²` : "Area not set"}
                    </p>
                  </div>
                </Popup>
              </Marker>
            </Fragment>
          );
        })}
      </MapContainer>

      {/* Map Controls */}
      <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2 animate-slide-in-right">
        <button
          onClick={() => setIsFullscreen(!isFullscreen)}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="p-2.5 glass-widget hover:bg-white/10 transition-colors rounded-xl"
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4 text-foreground" />
          ) : (
            <Maximize2 className="w-4 h-4 text-foreground" />
          )}
        </button>

        <button
          onClick={() => setRecenterTrigger((t) => t + 1)}
          aria-label="Recenter map"
          title="Recenter map"
          className="p-2.5 glass-widget hover:bg-white/10 transition-colors rounded-xl"
        >
          <Navigation className="w-4 h-4 text-foreground" />
        </button>

        {/* Zoom controls */}
        <div className="glass-widget rounded-xl overflow-hidden flex flex-col">
          <button
            onClick={() => doZoom("in")}
            aria-label="Zoom in"
            title="Zoom in"
            className="p-2 hover:bg-white/10 transition-colors flex items-center justify-center"
          >
            <Plus className="w-4 h-4 text-foreground" />
          </button>
          <div className="h-px bg-white/5" />
          <button
            onClick={() => doZoom("out")}
            aria-label="Zoom out"
            title="Zoom out"
            className="p-2 hover:bg-white/10 transition-colors flex items-center justify-center"
          >
            <Minus className="w-4 h-4 text-foreground" />
          </button>
        </div>

        <div className="glass-widget rounded-xl overflow-hidden">
          <div className="p-2 border-b border-white/5">
            <Layers className="w-4 h-4 text-muted-foreground" />
          </div>
          {tileLayers.map((layer, index) => (
            <button
              key={layer.name}
              onClick={() => setActiveLayer(index)}
              aria-label={`Switch to ${layer.name} base map`}
              title={`${layer.name} base map`}
              className={cn(
                "block w-full px-3 py-1.5 text-xs text-left hover:bg-white/5 transition-colors",
                activeLayer === index && "bg-cyan-500/10 text-cyan-400"
              )}
            >
              {layer.name}
            </button>
          ))}
        </div>
      </div>

      {/* Coordinates display — tracks the live map center */}
      <div className="absolute bottom-4 left-4 z-[1000]">
        <div className="glass-widget px-3 py-1.5 rounded-lg text-[10px] font-mono text-muted-foreground">
          {liveCenter[0].toFixed(4)}°N, {liveCenter[1].toFixed(4)}°E
        </div>
      </div>
    </div>
  );
}
