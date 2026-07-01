"use client";

import { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polygon, CircleMarker, ImageOverlay, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils";
import { Layers, Maximize2, Minimize2, Navigation, Crosshair } from "lucide-react";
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
}

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  regions?: any[];
  className?: string;
  overlay?: MapOverlay | null;
}

const defaultCenter: [number, number] = [22.5, 79.0];

const tileLayers = [
  {
    name: "Dark",
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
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
  overlay,
  overlayRef,
}: {
  overlay: MapOverlay | null;
  overlayRef: React.MutableRefObject<string | null>;
}) {
  const map = useMap();

  useEffect(() => {
    if (overlay && overlay.bounds) {
      const boundsKey = `${overlay.bounds.left}-${overlay.bounds.bottom}-${overlay.bounds.right}-${overlay.bounds.top}`;
      if (overlayRef.current !== boundsKey) {
        overlayRef.current = boundsKey;
        const bounds = L.latLngBounds(
          [overlay.bounds.bottom, overlay.bounds.left],
          [overlay.bounds.top, overlay.bounds.right]
        );
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 });
      }
    }
  }, [overlay, map, overlayRef]);

  return null;
}

export function MapView({
  center = defaultCenter,
  zoom = 5,
  regions = [],
  className,
  overlay = null,
}: MapViewProps) {
  const [activeLayer, setActiveLayer] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const overlayRef = useRef<string | null>(null);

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
        <FitBoundsOnOverlay overlay={overlay} overlayRef={overlayRef} />

        <TileLayer
          url={tileLayers[activeLayer].url}
          attribution={tileLayers[activeLayer].attribution}
        />

        {overlay && overlay.url && overlay.bounds && (
          <ImageOverlay
            url={overlay.url}
            bounds={[
              [overlay.bounds.bottom, overlay.bounds.left],
              [overlay.bounds.top, overlay.bounds.right],
            ]}
            opacity={0.7}
          />
        )}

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
            <div key={region.id}>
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
            </div>
          );
        })}
      </MapContainer>

      {/* Map Controls */}
      <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2 animate-slide-in-right">
        <button
          onClick={() => setIsFullscreen(!isFullscreen)}
          className="p-2.5 glass-widget hover:bg-white/10 transition-colors rounded-xl"
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4 text-foreground" />
          ) : (
            <Maximize2 className="w-4 h-4 text-foreground" />
          )}
        </button>

        <button className="p-2.5 glass-widget hover:bg-white/10 transition-colors rounded-xl">
          <Navigation className="w-4 h-4 text-foreground" />
        </button>

        <div className="glass-widget rounded-xl overflow-hidden">
          <div className="p-2 border-b border-white/5">
            <Layers className="w-4 h-4 text-muted-foreground" />
          </div>
          {tileLayers.map((layer, index) => (
            <button
              key={layer.name}
              onClick={() => setActiveLayer(index)}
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

      {/* Coordinates display */}
      <div className="absolute bottom-4 left-4 z-[1000]">
        <div className="glass-widget px-3 py-1.5 rounded-lg text-[10px] font-mono text-muted-foreground">
          {center[0].toFixed(4)}°N, {center[1].toFixed(4)}°E
        </div>
      </div>
    </div>
  );
}
