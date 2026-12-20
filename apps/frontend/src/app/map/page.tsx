"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { alpha } from "@mui/material/styles";
import { api } from "@/lib/api";
import type { ImageProcessState } from "@/lib/api";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useToast } from "@/components/Toast";
import { formatBytes, formatRelativeTime } from "@/lib/utils";
import { TimelineSlider } from "@/components/TimelineSlider";
import { WorkflowBar } from "@/components/map/WorkflowBar";
import { AddRegionDialog } from "@/components/map/AddRegionDialog";
import { FetchSatelliteDialog } from "@/components/map/FetchSatelliteDialog";
import { DetectChangesDialog } from "@/components/map/DetectChangesDialog";
import { DetectResultDialog } from "@/components/map/DetectResultDialog";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Drawer,
  FormControl,
  IconButton,
  LinearProgress,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import SatelliteAltRoundedIcon from "@mui/icons-material/SatelliteAltRounded";
import LayersRoundedIcon from "@mui/icons-material/LayersRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import StorageRoundedIcon from "@mui/icons-material/StorageRounded";
import CloudOffRoundedIcon from "@mui/icons-material/CloudOffRounded";
import Inventory2RoundedIcon from "@mui/icons-material/Inventory2Rounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import DeleteRoundedIcon from "@mui/icons-material/DeleteRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";

const DynamicMapView = dynamic(
  () => import("@/components/MapView").then((m) => ({ default: m.MapView })),
  { ssr: false }
);

const toDateMs = (raw: any): number | null => {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isFinite(d.getTime()) ? d.getTime() : null;
};

const LAYER_META = {
  vegetation: {
    name: "NDVI",
    label: "Vegetation (NDVI)",
    zIndex: 60,
    opacity: 0.55,
    color: "success.main",
    hex: "#10b981",
    ctx: "🌿",
  },
  water: {
    name: "NDWI",
    label: "Water (NDWI)",
    zIndex: 50,
    opacity: 0.55,
    color: "primary.main",
    hex: "#06b6d4",
    ctx: "💧",
  },
  urban: {
    name: "NDBI",
    label: "Urban (NDBI)",
    zIndex: 70,
    opacity: 0.5,
    color: "info.main",
    hex: "#8b5cf6",
    ctx: "🏙",
  },
} as const;

export default function MapPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout title="Map View">
          <Box sx={{ p: 3, display: "flex", flexDirection: "column", gap: 2 }}>
            <Skeleton variant="text" width={240} height={40} />
            <Skeleton variant="rounded" height={400} />
          </Box>
        </DashboardLayout>
      }
    >
      <MapPageContent />
    </Suspense>
  );
}

function MapPageContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const incomingAction = searchParams.get("action");
  const incomingChangeId = searchParams.get("id");
  const [regions, setRegions] = useState<any[]>([]);
  const [, setLoading] = useState(true);

  // Add Region form state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRegionName, setNewRegionName] = useState("");
  const [newRegionArea, setNewRegionArea] = useState("");
  const [newRegionRadius, setNewRegionRadius] = useState("50");
  const [newRegionLat, setNewRegionLat] = useState("28.6139");
  const [newRegionLng, setNewRegionLng] = useState("77.2090");
  const [creating, setCreating] = useState(false);

  // Fetch Satellite form state
  const [showFetchModal, setShowFetchModal] = useState(false);
  const [fetchRegionId, setFetchRegionId] = useState("");
  const [fetchStartDate, setFetchStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 90);
    return d.toISOString().split("T")[0];
  });
  const [fetchEndDate, setFetchEndDate] = useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [fetchMaxCloudCover, setFetchMaxCloudCover] = useState(20);
  const [fetchMaxResults, setFetchMaxResults] = useState(5);
  const [fetching, setFetching] = useState(false);

  const [timeline, setTimeline] = useState<[number, number]>([
    new Date("2020-01-01").getTime(),
    new Date().getTime(),
  ]);

  const [activeLayers, setActiveLayers] = useState<Record<string, boolean>>({
    vegetation: true,
    water: true,
    urban: true,
  });

  const [satelliteImages, setSatelliteImages] = useState<any[]>([]);
  const [imageStates, setImageStates] = useState<Record<string, ImageProcessState>>({});
  const [expandedImageId, setExpandedImageId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string>("");
  const [processingImage, setProcessingImage] = useState<string>("");
  const [downloadingImage, setDownloadingImage] = useState<string>("");
  const [processingIndices, setProcessingIndices] = useState<any>(null);
  const [selectedRegionId, setSelectedRegionId] = useState<string>("");

  // Detect Changes form state
  const [showDetectModal, setShowDetectModal] = useState(false);
  const [detectImageA, setDetectImageA] = useState<string>("");
  const [detectImageB, setDetectImageB] = useState<string>("");
  const [detecting, setDetecting] = useState(false);
  const [detectResult, setDetectResult] = useState<any>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadRegions = () => {
    return api.regions
      .list()
      .then((data) => {
        const mapped = data.map((r: any) => ({
          id: r.id,
          name: r.name,
          lat: Number(r.lat),
          lng: Number(r.lng),
          area: r.area || 0,
          geometry: r.geometry,
        }));
        setRegions(mapped);
        return mapped;
      })
      .catch(() => [])
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRegions();
  }, []);

  const refreshImageStates = async (images: any[]) => {
    const next: Record<string, ImageProcessState> = {};
    await Promise.all(
      images.map(async (img: any) => {
        try {
          const s = await api.processing.state(img.image_id);
          if (s && s.image_id) next[img.image_id] = s;
        } catch {
          /* skip */
        }
      })
    );
    setImageStates((prev) => ({ ...prev, ...next }));
  };

  const loadImagesForRegion = async (regionId: string) => {
    if (!regionId) {
      setSatelliteImages([]);
      return;
    }
    try {
      const images = await api.satellite.list(regionId);
      const list = images.images || [];
      setSatelliteImages(list);
      await refreshImageStates(list);
    } catch {
      setSatelliteImages([]);
    }
  };

  // Load images automatically whenever user changes selected region
  useEffect(() => {
    if (!selectedRegionId) return;
    let cancelled = false;
    api.satellite
      .list(selectedRegionId)
      .then(async (images) => {
        if (cancelled) return;
        const list = images.images || [];
        setSatelliteImages(list);
        await refreshImageStates(list);
      })
      .catch(() => {
        if (!cancelled) setSatelliteImages([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRegionId]);

  const openFetchModal = () => {
    const today = new Date();
    const start = new Date();
    start.setDate(today.getDate() - 90);
    setFetchStartDate(start.toISOString().split("T")[0]);
    setFetchEndDate(today.toISOString().split("T")[0]);
    if (!fetchRegionId && selectedRegionId) {
      setFetchRegionId(selectedRegionId);
    } else if (!fetchRegionId && regions.length > 0) {
      setFetchRegionId(String(regions[0].id));
    }
    setShowFetchModal(true);
  };

  // Deep-link handler: ?action=... (from dashboard shortcuts)
  useEffect(() => {
    if (!incomingAction) return;
    const action = incomingAction;
    const changeId = incomingChangeId;
    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", "/map");
    }
    const timer = setTimeout(() => {
      switch (action) {
        case "add_region":
          setShowCreateModal(true);
          break;
        case "fetch":
          openFetchModal();
          toast(
            "info",
            "Select a region and date range to search Copernicus Data Space."
          );
          break;
        case "detect":
          setShowDetectModal(true);
          break;
        case "view_ndvi":
        case "view_ndwi":
        case "view_ndbi": {
          setActiveLayers({
            vegetation: true,
            water: true,
            urban: true,
          });
          const labelMap: Record<string, string> = {
            view_ndvi: "NDVI (Vegetation)",
            view_ndwi: "NDWI (Water)",
            view_ndbi: "NDBI (Urban)",
          };
          toast(
            "info",
            `Showing ${labelMap[action]} alongside the other layers.`
          );
          break;
        }
        case "view_change": {
          if (!changeId) {
            toast("warning", "Missing change id");
            break;
          }
          api.changes
            .get(changeId)
            .then((change: any) => {
              setDetectResult(change);
              toast("success", `Loaded change ${change.id}`);
            })
            .catch((err: any) => {
              toast(
                "error",
                `Could not load change ${changeId}: ${err?.message || err}`
              );
            });
          break;
        }
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingAction, incomingChangeId]);

  const handleDeleteRegion = async (id: number, name: string) => {
    if (!confirm(`Delete region "${name}"?`)) return;
    try {
      await api.regions.delete(String(id));
      toast("success", `Region "${name}" deleted`);
      if (String(selectedRegionId) === String(id)) {
        setSelectedRegionId("");
        setSatelliteImages([]);
      }
      if (String(fetchRegionId) === String(id)) {
        setFetchRegionId("");
      }
      loadRegions();
    } catch {
      toast("error", "Failed to delete region");
    }
  };

  const handleCreateRegion = async () => {
    if (!newRegionName.trim()) return;
    const lat = parseFloat(newRegionLat);
    const lng = parseFloat(newRegionLng);
    const radiusKm = parseFloat(newRegionRadius) || 50;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      toast("error", "Latitude must be between -90 and 90");
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      toast("error", "Longitude must be between -180 and 180");
      return;
    }
    setCreating(true);
    try {
      const radiusLat = radiusKm / 111.32;
      const radiusLng = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
      const numPoints = 64;
      const circlePoints: number[][] = [];
      for (let i = 0; i < numPoints; i++) {
        const angle = (i / numPoints) * 2 * Math.PI;
        circlePoints.push([
          lng + radiusLng * Math.cos(angle),
          lat + radiusLat * Math.sin(angle),
        ]);
      }
      // Explicitly repeat the first vertex so PostGIS sees an exact closed ring
      circlePoints.push([circlePoints[0][0], circlePoints[0][1]]);

      const created = await api.regions.create({
        name: newRegionName.trim(),
        coordinates: { type: "Polygon", coordinates: [circlePoints] },
        area: newRegionArea ? parseFloat(newRegionArea) : undefined,
      });
      setShowCreateModal(false);
      setNewRegionName("");
      setNewRegionArea("");
      setNewRegionRadius("50");
      toast("success", "Region created successfully");
      await loadRegions();
      if (created?.id) {
        const idStr = String(created.id);
        setSelectedRegionId(idStr);
        setFetchRegionId(idStr);
      }
    } catch (err: any) {
      toast("error", err?.message || "Failed to create region");
    } finally {
      setCreating(false);
    }
  };

  const handleFetchSatellite = async () => {
    if (!fetchRegionId) return;
    setFetching(true);
    try {
      const result = await api.satellite.fetch({
        region_id: parseInt(fetchRegionId),
        start_date: fetchStartDate,
        end_date: fetchEndDate,
        max_cloud_cover: fetchMaxCloudCover,
        max_results: fetchMaxResults,
      });
      setShowFetchModal(false);
      setSelectedRegionId(String(fetchRegionId));
      toast("success", `Found ${result.count} satellite images`);
      await loadImagesForRegion(String(fetchRegionId));
    } catch (err: any) {
      toast("error", err?.message || "Failed to fetch satellite data");
    } finally {
      setFetching(false);
    }
  };

  const handleDownloadImage = async (imageId: string, regionId: number) => {
    setDownloadingImage(imageId);
    try {
      toast("info", "Starting download from Copernicus. This may take a moment...");
      await api.satellite.download(imageId);
      toast("success", `Image ${imageId} downloaded successfully!`);
      try {
        const images = await api.satellite.list(String(regionId));
        setSatelliteImages(images.images || []);
        await refreshImageStates(images.images || []);
      } catch (refresh_err: any) {
        toast(
          "warning",
          `Download succeeded but list refresh failed: ${refresh_err?.message || refresh_err}.`
        );
      }
    } catch (err: any) {
      toast("error", `Download failed: ${err.message || err}`);
    } finally {
      setDownloadingImage("");
    }
  };

  const handleViewAnalysis = async (imageId: string) => {
    const startTime = performance.now();
    try {
      const result = await api.processing.indices({
        image_id: imageId,
        indices: ["NDVI", "NDWI", "NDBI"],
      });
      const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);
      setProcessingIndices(result);
      setSelectedImage(imageId);
      const cleanup = (result as any).cleanup;
      const cached_count = Array.isArray(result.indices) ? result.indices.length : 3;
      const idxNames = Array.isArray(result.indices)
        ? result.indices.map((i: any) => i.index_name).join("·")
        : "NDVI·NDWI·NDBI";
      const cleanupSuffix =
        cleanup && cleanup.deleted
          ? ` · freed ${formatBytes(cleanup.freed_bytes_estimate) || "the ZIP"} from Drive`
          : cleanup && cleanup.skipped
          ? ` · full ZIP kept in Drive (${cleanup.reason || "retention"})`
          : "";
      toast(
        "success",
        `⚡ Loaded ${cached_count} indices (${idxNames}) from cache in ${elapsed}s${cleanupSuffix}`
      );
    } catch (err: any) {
      toast("error", `Could not load cached analysis: ${err?.message || err}`);
    }
  };

  const handleProcessImage = async (imageId: string) => {
    setProcessingImage(imageId);
    const startTime = performance.now();
    try {
      const liveState = imageStates[imageId] as ImageProcessState | undefined;
      const needsAcquisition =
        liveState &&
        (liveState.cleanup_status === "deleted" || liveState.downloaded === false);

      if (needsAcquisition || !liveState) {
        const rowMeta = satelliteImages.find((im: any) => im.image_id === imageId);
        const regionId = rowMeta?.region_id;
        if (regionId) {
          toast(
            "info",
            "Drive ZIP missing — re-acquiring from Copernicus (this may take 30-90 s)…"
          );
          try {
            await api.satellite.download(imageId);
            setImageStates((prev) => ({
              ...prev,
              [imageId]: {
                ...(prev[imageId] || {}),
                image_id: imageId,
                exists_in_db: true,
                downloaded: true,
                computed: false,
                cleanup_status: null,
              } as ImageProcessState,
            }));
          } catch (dl_err: any) {
            toast("error", `Cannot re-acquire ZIP: ${dl_err?.message || dl_err}`);
            setProcessingImage("");
            return;
          }
        }
      }

      const result = await api.processing.indices({
        image_id: imageId,
        indices: ["NDVI", "NDWI", "NDBI"],
      });
      const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);
      setProcessingIndices(result);
      setSelectedImage(imageId);
      try {
        const fresh = await api.processing.state(imageId);
        setImageStates((prev) => ({ ...prev, [imageId]: fresh }));
      } catch {
        setImageStates((prev) => ({
          ...prev,
          [imageId]: {
            ...(prev[imageId] || {}),
            image_id: imageId,
            exists_in_db: true,
            downloaded: true,
            computed: false,
            computed_count: 0,
          } as ImageProcessState,
        }));
      }
      const baseMsg = result.cached
        ? `⚡ Loaded from cache in ${elapsed}s`
        : `Computed NDVI/NDWI/NDBI in ${elapsed}s`;
      const cleanup = (result as any).cleanup;
      let cleanupSuffix = "";
      if (cleanup && cleanup.deleted) {
        const freed = formatBytes(cleanup.freed_bytes_estimate);
        cleanupSuffix = freed
          ? ` · freed ${freed} from Drive`
          : ` · Drive ZIP cleaned up`;
      } else if (cleanup && cleanup.skipped) {
        cleanupSuffix = ` · ZIP kept (${cleanup.reason || "retention"})`;
      } else if (cleanup && !cleanup.deleted && cleanup.reason) {
        cleanupSuffix = ` · Cleanup not done: ${cleanup.reason}`;
      }
      toast("success", `${baseMsg}${cleanupSuffix}`);
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (/no_zip|No downloaded ZIP|Drive file.*no longer|Locally.*missing/i.test(msg)) {
        toast("error", "Drive ZIP is gone. Click Download to re-acquire from Copernicus.");
      } else {
        toast("error", `Failed to compute indices: ${msg}`);
      }
    } finally {
      setProcessingImage("");
    }
  };

  const handleDetectChanges = async () => {
    if (!detectImageA || !detectImageB || !selectedRegionId) return;
    setDetecting(true);
    try {
      const result = await api.changes.detect({
        region_id: parseInt(selectedRegionId),
        image_a_id: detectImageA,
        image_b_id: detectImageB,
      });
      setDetectResult(result);
      setShowDetectModal(false);
      toast("success", `Change detected: ${result.severity} severity`);
    } catch (err: any) {
      toast("error", `Detection failed: ${err.message || err}`);
    } finally {
      setDetecting(false);
    }
  };

  const apiBase =
    (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) ||
    "http://localhost:3001";

  const handleExportMapData = () => {
    try {
      const rows = filteredSatelliteImages.map((img: any) => {
        const s = imageStates[img.image_id];
        const meta = img.metadata || {};
        return {
          image_id: img.image_id,
          region_id: img.region_id ?? "",
          date: img.date ?? "",
          cloud_cover: img.cloud_cover ?? "",
          source: meta.source ?? "Sentinel-2",
          resolution: meta.resolution ?? "10m",
          product_name: meta.product_name ?? "",
          storage: meta.storage ?? "",
          cleanup_status: meta.cleanup_status ?? "",
          downloaded: s?.downloaded ?? "",
          computed: s?.computed ?? "",
          computed_count: s?.computed_count ?? "",
          size_bytes: s?.size_bytes ?? meta.size_bytes ?? "",
          freed_bytes: s?.freed_bytes ?? "",
          last_computed_at: s?.last_computed_at ?? "",
        };
      });
      const headers = Object.keys(rows[0] || { image_id: "" });
      const escape = (v: any) => {
        const s = v === null || v === undefined ? "" : String(v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const csv = [
        headers.join(","),
        ...rows.map((r) => headers.map((h) => escape((r as any)[h])).join(",")),
      ].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `geowatch_map_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast("success", `Exported ${rows.length} satellite rows to CSV`);
    } catch (err: any) {
      toast("error", `Export failed: ${err?.message || err}`);
    }
  };

  const filteredSatelliteImages = satelliteImages.filter((img) => {
    const ts = toDateMs(img.date);
    if (ts === null) return true;
    return ts >= timeline[0] && ts <= timeline[1];
  });

  const computedCount = useMemo(
    () =>
      satelliteImages.filter((img) => imageStates[img.image_id]?.computed)
        .length,
    [satelliteImages, imageStates]
  );

  const timelineBounds = useMemo(() => {
    const fallback = {
      start: "2020-01-01",
      end: new Date().toISOString().split("T")[0],
    };
    if (!satelliteImages.length) return fallback;
    const ts = satelliteImages
      .map((img) => toDateMs(img.date))
      .filter((t): t is number => t !== null);
    if (!ts.length) return fallback;
    return {
      start: new Date(Math.min(...ts)).toISOString().split("T")[0],
      end: new Date(Math.max(...ts)).toISOString().split("T")[0],
    };
  }, [satelliteImages]);

  const mapOverlays = useMemo(() => {
    if (!processingIndices?.indices || !processingIndices?.image_id) return [];
    const bust = encodeURIComponent(
      String(processingIndices.computed_at || processingIndices.image_id)
    );
    return Object.entries(activeLayers)
      .filter(([, active]) => active)
      .map(([id]) => {
        const meta = LAYER_META[id as keyof typeof LAYER_META];
        const idx = processingIndices.indices.find(
          (i: any) => i.index_name === meta.name
        );
        if (!idx || !processingIndices.bounds) return null;
        return {
          url: `${apiBase}/process/full_png/${processingIndices.image_id}/${meta.name}?v=${bust}`,
          bounds: processingIndices.bounds,
          opacity: meta.opacity,
          zIndex: meta.zIndex,
          name: meta.label,
        };
      })
      .filter(Boolean) as any[];
  }, [processingIndices, activeLayers, apiBase]);

  const selectedRegionCenter = useMemo<[number, number]>(() => {
    const r = regions.find((reg) => String(reg.id) === String(selectedRegionId));
    if (r && Number.isFinite(r.lat) && Number.isFinite(r.lng)) {
      return [r.lat, r.lng];
    }
    return [22.5, 79.0];
  }, [regions, selectedRegionId]);

  return (
    <DashboardLayout title="Map View">
      <Box
        sx={{
          flex: "none",
          position: "relative",
          display: "flex",
          overflow: "hidden",
          minHeight: 0,
          height: "calc(100dvh - 64px)",
          maxHeight: "calc(100dvh - 64px)",
        }}
      >
        <Box sx={{ flex: 1, position: "relative", zIndex: 0, minWidth: 0 }}>
          <DynamicMapView
            regions={regions}
            center={[22.5, 79.0]}
            zoom={5}
            className="w-full h-full"
            overlays={mapOverlays}
          />

          {/* Connected 3-step Analysis Workflow Bar */}
          <WorkflowBar
            regionCount={regions.length}
            satelliteCount={satelliteImages.length}
            computedCount={computedCount}
            onAddRegion={() => setShowCreateModal(true)}
            onFetchSatellite={openFetchModal}
            onDetectChanges={() => setShowDetectModal(true)}
          />

          {/* Mobile floating layer toggle */}
          <Button
            startIcon={<LayersRoundedIcon />}
            onClick={() => setDrawerOpen(true)}
            sx={{
              position: "absolute",
              bottom: 24,
              right: { xs: 16, md: 24 },
              zIndex: 1100,
              display: { xs: "flex", md: "none" },
              borderRadius: 999,
              textTransform: "none",
              fontWeight: 700,
              backdropFilter: "blur(14px)",
            }}
            variant="contained"
          >
            Layers
          </Button>
        </Box>

        {/* Desktop right panel */}
        <Box sx={{ display: { xs: "none", md: "flex" }, height: "100%", minHeight: 0 }}>
          <PanelContent
            regions={regions}
            activeLayers={activeLayers}
            setActiveLayers={setActiveLayers}
            selectedRegionId={selectedRegionId}
            setSelectedRegionId={setSelectedRegionId}
            onAddRegion={() => setShowCreateModal(true)}
            onFetchSatellite={openFetchModal}
            onDetectChanges={() => setShowDetectModal(true)}
            onDeleteRegion={handleDeleteRegion}
            satelliteImages={satelliteImages}
            filteredSatelliteImages={filteredSatelliteImages}
            imageStates={imageStates}
            computedCount={computedCount}
            selectedImage={selectedImage}
            setSelectedImage={setSelectedImage}
            expandedImageId={expandedImageId}
            setExpandedImageId={setExpandedImageId}
            processingImage={processingImage}
            downloadingImage={downloadingImage}
            onDownload={handleDownloadImage}
            onProcess={handleProcessImage}
            onView={handleViewAnalysis}
            processingIndices={processingIndices}
            timelineBounds={timelineBounds}
            timeline={timeline}
            setTimeline={setTimeline}
            onExport={handleExportMapData}
          />
        </Box>
      </Box>

      {/* Mobile drawer */}
      <Drawer
        anchor="bottom"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        slotProps={{
          paper: {
            sx: {
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              maxHeight: "82vh",
            },
          },
        }}
        sx={{ display: { xs: "block", md: "none" } }}
      >
        <PanelContent
          inDrawer
          regions={regions}
          activeLayers={activeLayers}
          setActiveLayers={setActiveLayers}
          selectedRegionId={selectedRegionId}
          setSelectedRegionId={setSelectedRegionId}
          onAddRegion={() => {
            setDrawerOpen(false);
            setShowCreateModal(true);
          }}
          onFetchSatellite={() => {
            setDrawerOpen(false);
            openFetchModal();
          }}
          onDetectChanges={() => {
            setDrawerOpen(false);
            setShowDetectModal(true);
          }}
          onDeleteRegion={handleDeleteRegion}
          satelliteImages={satelliteImages}
          filteredSatelliteImages={filteredSatelliteImages}
          imageStates={imageStates}
          computedCount={computedCount}
          selectedImage={selectedImage}
          setSelectedImage={setSelectedImage}
          expandedImageId={expandedImageId}
          setExpandedImageId={setExpandedImageId}
          processingImage={processingImage}
          downloadingImage={downloadingImage}
          onDownload={handleDownloadImage}
          onProcess={handleProcessImage}
          onView={handleViewAnalysis}
          processingIndices={processingIndices}
          timelineBounds={timelineBounds}
          timeline={timeline}
          setTimeline={setTimeline}
          onExport={handleExportMapData}
        />
      </Drawer>

      {/* Upgraded Add Region Modal */}
      <AddRegionDialog
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        name={newRegionName}
        setName={setNewRegionName}
        lat={newRegionLat}
        setLat={setNewRegionLat}
        lng={newRegionLng}
        setLng={setNewRegionLng}
        radius={newRegionRadius}
        setRadius={setNewRegionRadius}
        area={newRegionArea}
        setArea={setNewRegionArea}
        creating={creating}
        onCreate={handleCreateRegion}
        mapCenter={selectedRegionCenter}
      />

      {/* Upgraded Fetch Satellite Modal */}
      <FetchSatelliteDialog
        open={showFetchModal}
        onClose={() => setShowFetchModal(false)}
        regions={regions}
        regionId={fetchRegionId}
        setRegionId={setFetchRegionId}
        startDate={fetchStartDate}
        setStartDate={setFetchStartDate}
        endDate={fetchEndDate}
        setEndDate={setFetchEndDate}
        maxCloudCover={fetchMaxCloudCover}
        setMaxCloudCover={setFetchMaxCloudCover}
        maxResults={fetchMaxResults}
        setMaxResults={setFetchMaxResults}
        fetching={fetching}
        onFetch={handleFetchSatellite}
        onOpenAddRegion={() => {
          setShowFetchModal(false);
          setShowCreateModal(true);
        }}
      />

      {/* Upgraded Detect Changes Modal */}
      <DetectChangesDialog
        open={showDetectModal}
        onClose={() => setShowDetectModal(false)}
        regions={regions}
        selectedRegionId={selectedRegionId}
        setSelectedRegionId={setSelectedRegionId}
        satelliteImages={satelliteImages}
        imageStates={imageStates}
        imageA={detectImageA}
        setImageA={setDetectImageA}
        imageB={detectImageB}
        setImageB={setDetectImageB}
        detecting={detecting}
        onDetect={handleDetectChanges}
      />

      {/* Upgraded Detect Result Modal */}
      <DetectResultDialog
        result={detectResult}
        onClose={() => setDetectResult(null)}
      />
    </DashboardLayout>
  );
}

function PanelContent({
  inDrawer = false,
  regions,
  activeLayers,
  setActiveLayers,
  selectedRegionId,
  setSelectedRegionId,
  onAddRegion,
  onFetchSatellite,
  onDetectChanges,
  onDeleteRegion,
  satelliteImages,
  filteredSatelliteImages,
  imageStates,
  computedCount,
  selectedImage,
  setSelectedImage,
  expandedImageId,
  setExpandedImageId,
  processingImage,
  downloadingImage,
  onDownload,
  onProcess,
  onView,
  processingIndices,
  timelineBounds,
  timeline,
  setTimeline,
  onExport,
}: any) {
  return (
    <Box
      sx={{
        width: inDrawer ? "100%" : 300,
        display: "flex",
        flexDirection: "column",
        gap: 0.85,
        p: 1.25,
        borderLeft: inDrawer ? 0 : 1,
        borderColor: "divider",
        backdropFilter: "blur(14px)",
        bgcolor: (t) =>
          t.palette.mode === "dark"
            ? "rgba(11, 17, 32, 0.78)"
            : "rgba(248, 250, 252, 0.88)",
        height: "100%",
        minHeight: 0,
        overflowY: "auto",
        overscrollBehavior: "contain",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
      }}
    >
      {/* Workflow Status Overview */}
      <Box
        sx={{
          p: 1,
          borderRadius: 2,
          border: 1,
          borderColor: "divider",
          background: (t) =>
            t.palette.mode === "dark"
              ? "linear-gradient(135deg, rgba(6,182,212,0.08) 0%, rgba(16,185,129,0.05) 100%)"
              : "linear-gradient(135deg, rgba(6,182,212,0.06) 0%, rgba(16,185,129,0.04) 100%)",
        }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.75 }}>
          <Typography
            variant="caption"
            sx={{
              fontWeight: 800,
              fontSize: "0.64rem",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "primary.main",
            }}
          >
            Pipeline Status
          </Typography>
          <Chip
            label={computedCount >= 2 ? "Ready" : "In Progress"}
            size="small"
            color={computedCount >= 2 ? "success" : "primary"}
            variant="outlined"
            sx={{ height: 18, fontSize: "0.58rem", fontWeight: 700 }}
          />
        </Stack>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 0.65,
          }}
        >
          <MiniCounter
            label="Regions"
            value={regions.length}
            accent="#06b6d4"
            onClick={onAddRegion}
          />
          <MiniCounter
            label="Scenes"
            value={satelliteImages.length}
            accent="#10b981"
            onClick={onFetchSatellite}
          />
          <MiniCounter
            label="Analyzed"
            value={computedCount}
            accent="#f59e0b"
            onClick={onDetectChanges}
          />
        </Box>
      </Box>

      <Section
        icon={<LayersRoundedIcon fontSize="small" />}
        title="Map Layers"
        defaultExpanded
      >
        <Stack gap={0.65}>
          {Object.entries(activeLayers).map(([id, active]) => {
            const meta = LAYER_META[id as keyof typeof LAYER_META];
            return (
              <Stack
                key={id}
                component="label"
                direction="row"
                alignItems="center"
                gap={1}
                sx={{
                  px: 1,
                  py: 0.55,
                  borderRadius: 1.5,
                  border: 1,
                  borderColor: active ? alpha(meta.hex, 0.55) : "divider",
                  bgcolor: active ? alpha(meta.hex, 0.08) : "transparent",
                  transition: "all 150ms",
                  cursor: "pointer",
                }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    bgcolor: active ? meta.hex : "divider",
                    boxShadow: active ? `0 0 8px ${meta.hex}` : "none",
                  }}
                />
                <Typography variant="caption" sx={{ flex: 1, fontWeight: 600, fontSize: "0.74rem" }}>
                  {meta.label}
                </Typography>
                <Switch
                  size="small"
                  checked={Boolean(active)}
                  slotProps={{
                    input: { "aria-label": `${meta.label} overlay` },
                  }}
                  onChange={(e) =>
                    setActiveLayers((p: Record<string, boolean>) => ({
                      ...p,
                      [id]: e.target.checked,
                    }))
                  }
                />
              </Stack>
            );
          })}
        </Stack>
      </Section>

      <Section
        icon={<PlaceRoundedIcon fontSize="small" />}
        title="Regions"
        defaultExpanded
        action={
          <IconButton
            size="small"
            component="div"
            role="button"
            tabIndex={0}
            aria-label="Add new region"
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              onAddRegion();
            }}
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                e.preventDefault();
                onAddRegion();
              }
            }}
            sx={{
              cursor: "pointer",
              outline: "none",
              "&:focus-visible": {
                outline: "2px solid",
                outlineColor: "primary.main",
                outlineOffset: "2px",
              },
            }}
          >
            <AddRoundedIcon fontSize="small" />
          </IconButton>
        }
      >
        <Stack direction="row" gap={1}>
          <FormControl size="small" fullWidth>
            <Select
              value={selectedRegionId}
              onChange={(e) => setSelectedRegionId(String(e.target.value))}
              displayEmpty
              inputProps={{ "aria-label": "Select monitored region" }}
              renderValue={(v) => {
                if (!v)
                  return (
                    <Typography variant="body2" color="text.secondary">
                      Select region
                    </Typography>
                  );
                const r = regions.find(
                  (rr: any) => String(rr.id) === String(v)
                );
                return r ? r.name : "Select region";
              }}
            >
              <MenuItem value="">Select region</MenuItem>
              {regions.map((r: any) => (
                <MenuItem key={r.id} value={String(r.id)}>
                  {r.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <IconButton
            size="small"
            color="error"
            disabled={!selectedRegionId}
            aria-label="Delete selected region"
            onClick={() => {
              if (!selectedRegionId) return;
              const r = regions.find(
                (rr: any) => String(rr.id) === String(selectedRegionId)
              );
              if (r) {
                onDeleteRegion(r.id, r.name);
              }
            }}
          >
            <DeleteRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Section>

      <Section
        icon={<SatelliteAltRoundedIcon fontSize="small" />}
        title="Satellite Images"
        defaultExpanded
        trailing={
          <Chip
            label={`${filteredSatelliteImages.length}/${satelliteImages.length}`}
            size="small"
            variant="outlined"
            sx={{ fontWeight: 700, height: 22 }}
          />
        }
      >
        {satelliteImages.length > 0 ? (
          <Stack gap={1}>
            {filteredSatelliteImages.map((img: any) => (
              <SatelliteRow
                key={img.image_id}
                img={img}
                state={imageStates[img.image_id]}
                selected={selectedImage === img.image_id}
                expanded={expandedImageId === img.image_id}
                processing={processingImage === img.image_id}
                downloading={downloadingImage === img.image_id}
                onSelect={() => setSelectedImage(img.image_id)}
                onExpand={() =>
                  setExpandedImageId(
                    expandedImageId === img.image_id ? null : img.image_id
                  )
                }
                onDownload={() => onDownload(img.image_id, img.region_id)}
                onProcess={() => onProcess(img.image_id)}
                onView={() => onView(img.image_id)}
              />
            ))}
            {filteredSatelliteImages.length === 0 && (
              <Typography variant="caption" sx={{ color: "text.secondary", py: 1 }}>
                No images in the selected date range. Widen the timeline.
              </Typography>
            )}
          </Stack>
        ) : (
          <Stack gap={1} alignItems="flex-start">
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              No images loaded for this region yet.
            </Typography>
            <Button
              size="small"
              variant="outlined"
              color="success"
              startIcon={<SatelliteAltRoundedIcon sx={{ fontSize: 14 }} />}
              onClick={onFetchSatellite}
              sx={{ fontSize: "0.72rem" }}
            >
              Fetch Satellite Scenes
            </Button>
          </Stack>
        )}
      </Section>

      {processingIndices && (
        <Section
          icon={<InsightsRoundedIcon fontSize="small" />}
          title="Index Results"
          defaultExpanded
        >
          <Stack gap={1.25}>
            {processingIndices.indices?.map((idx: any) => (
              <IndexCard key={idx.index_name} idx={idx} />
            ))}
          </Stack>
        </Section>
      )}

      <Section
        icon={<AccessTimeRoundedIcon fontSize="small" />}
        title="Timeline"
      >
        <TimelineSlider
          startDate={timelineBounds.start}
          endDate={timelineBounds.end}
          value={timeline}
          onChange={setTimeline}
        />
      </Section>

      <Box sx={{ mt: "auto" }}>
        <Button
          variant="contained"
          fullWidth
          startIcon={<DownloadRoundedIcon />}
          onClick={onExport}
          disabled={filteredSatelliteImages.length === 0}
          sx={{
            background:
              "linear-gradient(135deg, rgba(6,182,212,0.18) 0%, rgba(16,185,129,0.12) 100%)",
            border: 1,
            borderColor: "primary.light",
            color: "primary.main",
            textTransform: "none",
            fontWeight: 700,
            "&:hover": {
              background:
                "linear-gradient(135deg, rgba(6,182,212,0.28) 0%, rgba(16,185,129,0.18) 100%)",
            },
          }}
        >
          Export Map Data
        </Button>
      </Box>
    </Box>
  );
}

function MiniCounter({
  label,
  value,
  accent,
  onClick,
}: {
  label: string;
  value: number;
  accent: string;
  onClick: () => void;
}) {
  return (
    <Box
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      sx={{
        p: 1,
        borderRadius: 1.75,
        border: 1,
        borderColor: alpha(accent, 0.28),
        bgcolor: alpha(accent, 0.08),
        textAlign: "center",
        cursor: "pointer",
        transition: "all 150ms",
        "&:hover": {
          borderColor: accent,
          transform: "translateY(-1px)",
        },
      }}
    >
      <Typography
        variant="subtitle2"
        sx={{ fontWeight: 800, color: accent, fontFamily: "monospace", lineHeight: 1.1 }}
      >
        {value}
      </Typography>
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", fontSize: "0.62rem", fontWeight: 600 }}
      >
        {label}
      </Typography>
    </Box>
  );
}

function Section({
  icon,
  title,
  action,
  trailing,
  defaultExpanded = false,
  bodyMaxHeight,
  bodyMinHeight = 0,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  action?: React.ReactNode;
  trailing?: React.ReactNode;
  defaultExpanded?: boolean;
  bodyMaxHeight?: number | string;
  bodyMinHeight?: number | string;
  children: React.ReactNode;
}) {
  return (
    <Accordion
      defaultExpanded={defaultExpanded}
      disableGutters
      elevation={0}
      square={false}
      sx={{
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        overflow: "hidden",
        "&:before": { display: "none" },
        "&.Mui-expanded": { my: 0 },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreRoundedIcon fontSize="small" />}
        sx={{
          minHeight: 36,
          px: 1.25,
          py: 0,
          "& .MuiAccordionSummary-content": {
            my: 0.5,
            alignItems: "center",
            gap: 0.75,
          },
          "& .MuiAccordionSummary-expandIconWrapper": {
            color: "text.secondary",
          },
        }}
      >
        <Box
          sx={{
            color: "primary.main",
            display: "flex",
            alignItems: "center",
          }}
        >
          {icon}
        </Box>
        <Typography
          variant="caption"
          sx={{ fontWeight: 700, fontSize: "0.78rem", color: "text.primary", flex: 1 }}
        >
          {title}
        </Typography>
        {trailing}
        {action}
      </AccordionSummary>
      <AccordionDetails
        sx={{
          px: 1.25,
          pb: 1.25,
          pt: 0,
          ...(bodyMaxHeight !== undefined
            ? {
                maxHeight: bodyMaxHeight,
                minHeight: bodyMinHeight,
                overflowY: "auto",
                pr: 1,
              }
            : {}),
        }}
      >
        {children}
      </AccordionDetails>
    </Accordion>
  );
}

function SatelliteRow({
  img,
  state,
  selected,
  expanded,
  processing,
  downloading,
  onSelect,
  onExpand,
  onDownload,
  onProcess,
  onView,
}: {
  img: any;
  state?: ImageProcessState;
  selected: boolean;
  expanded: boolean;
  processing: boolean;
  downloading: boolean;
  onSelect: () => void;
  onExpand: () => void;
  onDownload: () => void;
  onProcess: () => void;
  onView: () => void;
}) {
  const computed = state?.computed ?? false;
  const downloaded = state?.computed ? true : state?.downloaded ?? false;
  const meta = img.metadata || {};
  const sizeSeen = state?.size_bytes ?? meta?.size_bytes ?? 0;

  let cta: React.ReactNode;
  if (!state) {
    cta = (
      <Chip
        label="..."
        size="small"
        variant="outlined"
        sx={{ height: 22, fontWeight: 700 }}
      />
    );
  } else if (computed) {
    cta = (
      <Button
        size="small"
        variant="contained"
        color="success"
        onClick={(e) => {
          e.stopPropagation();
          onView();
        }}
        disabled={processing}
        startIcon={
          processing ? (
            <CircularProgress size={12} color="inherit" />
          ) : (
            <BoltRoundedIcon fontSize="small" />
          )
        }
        sx={{ minWidth: 0, px: 1.25, py: 0.45, fontSize: "0.7rem", fontWeight: 700 }}
      >
        View
      </Button>
    );
  } else if (downloaded) {
    cta = (
      <Button
        size="small"
        variant="outlined"
        color="primary"
        onClick={(e) => {
          e.stopPropagation();
          onProcess();
        }}
        disabled={processing}
        startIcon={processing ? <CircularProgress size={12} /> : undefined}
        sx={{ minWidth: 0, px: 1.25, py: 0.45, fontSize: "0.7rem", fontWeight: 700 }}
      >
        Process
      </Button>
    );
  } else {
    cta = (
      <Button
        size="small"
        variant="outlined"
        color="success"
        onClick={(e) => {
          e.stopPropagation();
          onDownload();
        }}
        disabled={downloading}
        startIcon={
          downloading ? (
            <CircularProgress size={12} />
          ) : (
            <DownloadRoundedIcon fontSize="small" />
          )
        }
        sx={{ minWidth: 0, px: 1.25, py: 0.45, fontSize: "0.7rem", fontWeight: 700 }}
      >
        Download
      </Button>
    );
  }

  return (
    <Box
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`Select satellite image ${img.image_id} from ${img.date}`}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      sx={{
        borderRadius: 2,
        border: 1,
        borderColor: selected ? "success.main" : "divider",
        bgcolor: selected
          ? (t) =>
              t.palette.mode === "dark"
                ? "rgba(16,185,129,0.1)"
                : "rgba(16,185,129,0.06)"
          : "transparent",
        cursor: "pointer",
        transition: "all 150ms",
        "&:hover": { borderColor: "primary.light" },
      }}
      onClick={onSelect}
    >
      <Stack direction="row" alignItems="center" gap={1} sx={{ p: 1.15 }}>
        <Tooltip title={expanded ? "Hide details" : "View details"}>
          <IconButton
            size="small"
            aria-label={
              expanded
                ? `Hide details for ${img.image_id}`
                : `View details for ${img.image_id}`
            }
            aria-expanded={expanded}
            onClick={(e) => {
              e.stopPropagation();
              onExpand();
            }}
            sx={{
              color: expanded ? "primary.main" : "text.secondary",
              border: 1,
              borderColor: expanded ? "primary.main" : "divider",
            }}
          >
            {expanded ? (
              <VisibilityOffRoundedIcon fontSize="small" aria-hidden="true" />
            ) : (
              <VisibilityRoundedIcon fontSize="small" aria-hidden="true" />
            )}
          </IconButton>
        </Tooltip>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            variant="caption"
            sx={{
              fontFamily: "monospace",
              fontWeight: 700,
              color: "text.primary",
              display: "block",
            }}
            noWrap
          >
            {img.image_id}
          </Typography>

          <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.25 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.66rem" }}>
              {img.date}
            </Typography>
            <Box
              sx={{
                width: 2,
                height: 2,
                borderRadius: "50%",
                bgcolor: "text.disabled",
              }}
            />
            <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.66rem" }}>
              {img.cloud_cover}% cloud
            </Typography>
          </Stack>

          {/* 3-stage pipeline pill indicator */}
          <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.6 }}>
            <StageDot label="Fetched" active color="#06b6d4" />
            <Box sx={{ width: 8, height: 1, bgcolor: downloaded ? "#10b981" : "divider" }} />
            <StageDot label="DL" active={downloaded} color="#f59e0b" />
            <Box sx={{ width: 8, height: 1, bgcolor: computed ? "#10b981" : "divider" }} />
            <StageDot label="Cached" active={computed} color="#10b981" />
          </Stack>
        </Box>

        <Box>{cta}</Box>
      </Stack>

      {expanded && (
        <Box
          component="dl"
          aria-label={`Metadata for ${img.image_id}`}
          sx={{
            m: 0,
            borderTop: 1,
            borderColor: "divider",
            px: 1.5,
            py: 1.25,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            rowGap: 0.75,
            columnGap: 1.5,
            fontSize: "0.65rem",
            bgcolor: (t) =>
              t.palette.mode === "dark"
                ? "rgba(255,255,255,0.02)"
                : "rgba(0,0,0,0.02)",
          }}
        >
          <DetailRow label="Source" value={meta?.source || "Sentinel-2"} />
          <DetailRow label="Resolution" value={meta?.resolution || "10m"} />
          <DetailRow label="Bands" value={(meta?.bands || []).join(", ") || "—"} />
          <DetailRow label="Product" value={meta?.product_name || "—"} />
          <DetailRow
            label="Storage"
            value={
              meta?.storage === "google_drive" ? (
                <Stack direction="row" alignItems="center" gap={0.5}>
                  <Inventory2RoundedIcon
                    sx={{ fontSize: 12, color: "success.main" }}
                  />
                  <Typography
                    variant="caption"
                    sx={{ color: "success.main", fontWeight: 700 }}
                  >
                    Google Drive
                  </Typography>
                </Stack>
              ) : meta?.cleanup_status === "deleted" ? (
                <Stack direction="row" alignItems="center" gap={0.5}>
                  <CloudOffRoundedIcon
                    sx={{ fontSize: 12, color: "warning.main" }}
                  />
                  <Typography
                    variant="caption"
                    sx={{ color: "warning.main", fontWeight: 700 }}
                  >
                    Drive deleted
                  </Typography>
                </Stack>
              ) : (
                <Stack direction="row" alignItems="center" gap={0.5}>
                  <StorageRoundedIcon
                    sx={{ fontSize: 12, color: "text.secondary" }}
                  />
                  <Typography
                    variant="caption"
                    sx={{ color: "text.secondary", fontWeight: 700 }}
                  >
                    PostgreSQL only
                  </Typography>
                </Stack>
              )
            }
          />
          <DetailRow label="Size" value={sizeSeen ? formatBytes(sizeSeen) : "—"} />
          {meta?.drive_id && (
            <Box
              sx={{
                gridColumn: "span 2",
                display: "flex",
                alignItems: "center",
                gap: 0.75,
              }}
            >
              <Typography
                variant="caption"
                sx={{ color: "text.secondary", fontWeight: 600 }}
              >
                Drive ID:
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  fontFamily: "monospace",
                  color: "text.primary",
                  flex: 1,
                  minWidth: 0,
                }}
                noWrap
                title={meta.drive_id}
              >
                {meta.drive_id}
              </Typography>
              <IconButton
                size="small"
                component="a"
                href={`https://drive.google.com/file/d/${meta.drive_id}/view`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={
                  meta.product_name
                    ? `Open ${meta.product_name} in Google Drive`
                    : "Open file in Google Drive"
                }
                onClick={(e) => e.stopPropagation()}
                sx={{ color: "primary.main" }}
              >
                <OpenInNewRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
              </IconButton>
            </Box>
          )}
          {meta?.cleanup_status && (
            <Box
              sx={{
                gridColumn: "span 2",
                display: "flex",
                alignItems: "center",
                gap: 0.75,
              }}
            >
              <Typography
                variant="caption"
                sx={{ color: "text.secondary", fontWeight: 600 }}
              >
                Cleanup:
              </Typography>
              <Chip
                icon={<CheckCircleRoundedIcon sx={{ fontSize: 12 }} />}
                label={`${meta.cleanup_status}${
                  state?.freed_bytes
                    ? ` · freed ${formatBytes(state.freed_bytes)}`
                    : ""
                }`}
                size="small"
                variant="outlined"
                sx={{
                  fontSize: "0.65rem",
                  height: 18,
                  fontWeight: 700,
                  color:
                    meta.cleanup_status === "deleted"
                      ? "warning.main"
                      : "text.primary",
                }}
              />
            </Box>
          )}
          {state?.computed && (
            <Box
              sx={{
                gridColumn: "span 2",
                display: "flex",
                alignItems: "center",
                gap: 0.75,
              }}
            >
              <CheckCircleRoundedIcon
                sx={{ fontSize: 14, color: "success.main" }}
              />
              <Typography
                variant="caption"
                sx={{ color: "success.main", fontWeight: 700 }}
              >
                {state.computed_count} indices cached
              </Typography>
              {state.last_computed_at && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  · {formatRelativeTime(state.last_computed_at)}
                </Typography>
              )}
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}

function StageDot({
  label,
  active,
  color,
}: {
  label: string;
  active: boolean;
  color: string;
}) {
  return (
    <Stack direction="row" alignItems="center" gap={0.35}>
      <Box
        sx={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          bgcolor: active ? color : "divider",
          boxShadow: active ? `0 0 6px ${alpha(color, 0.7)}` : "none",
        }}
      />
      <Typography
        variant="caption"
        sx={{
          fontSize: "0.58rem",
          fontWeight: active ? 700 : 500,
          color: active ? color : "text.disabled",
          lineHeight: 1,
        }}
      >
        {label}
      </Typography>
    </Stack>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, m: 0, minWidth: 0 }}>
      <Typography
        component="dt"
        variant="caption"
        sx={{ color: "text.secondary", fontWeight: 600, m: 0, flexShrink: 0 }}
      >
        {label}:
      </Typography>
      {typeof value === "string" ? (
        <Typography
          component="dd"
          variant="caption"
          sx={{ color: "text.primary", fontFamily: "monospace", m: 0, minWidth: 0 }}
          noWrap
          title={value}
        >
          {value}
        </Typography>
      ) : (
        <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
          {value}
        </Box>
      )}
    </Box>
  );
}

function IndexCard({ idx }: { idx: any }) {
  const meta =
    LAYER_META[
      idx.index_name === "NDVI"
        ? "vegetation"
        : idx.index_name === "NDWI"
        ? "water"
        : "urban"
    ];

  const stats = idx.statistics;

  return (
    <Card
      key={idx.index_name}
      elevation={0}
      sx={{
        p: 1.5,
        bgcolor: (t) =>
          t.palette.mode === "dark"
            ? "rgba(255,255,255,0.03)"
            : "rgba(0,0,0,0.03)",
        border: 1,
        borderColor: "divider",
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 1 }}
      >
        <Typography variant="body2" sx={{ fontWeight: 800, color: meta.color }}>
          {meta.ctx} {idx.index_name}
        </Typography>
        {idx.tile_url && (
          <Stack direction="row" spacing={0.5} alignItems="center">
            <IconButton
              size="small"
              component="a"
              href={idx.tile_url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${idx.index_name} tile in a new tab`}
              sx={{ color: "primary.main" }}
            >
              <LinkRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
            </IconButton>
          </Stack>
        )}
      </Stack>
      {idx.values && (
        <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
          <StatPill label="Min" value={idx.values.min?.toFixed(3)} />
          <StatPill label="Max" value={idx.values.max?.toFixed(3)} />
          <StatPill label="Mean" value={idx.values.mean?.toFixed(3)} />
        </Stack>
      )}
      {stats && <IndexBars indexName={idx.index_name} stats={stats} />}
      {idx.error && (
        <Alert severity="error" variant="outlined" sx={{ mt: 1 }}>
          {idx.error}
        </Alert>
      )}
    </Card>
  );
}

function StatPill({ label, value }: { label: string; value: any }) {
  return (
    <Box sx={{ flex: 1, textAlign: "center", p: 0.5 }}>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{ fontWeight: 700, color: "text.primary", fontFamily: "monospace" }}
      >
        {value}
      </Typography>
    </Box>
  );
}

function IndexBars({ indexName, stats }: { indexName: string; stats: any }) {
  type Bar = {
    label: string;
    value: number;
    color: "success" | "warning" | "error" | "info" | "primary";
  };
  let bars: Bar[] = [];
  if (indexName === "NDVI") {
    bars = [
      { label: "Healthy", value: stats.healthy_vegetation, color: "success" },
      { label: "Stressed", value: stats.stressed, color: "warning" },
      { label: "Bare", value: stats.bare_soil, color: "error" },
    ];
  } else if (indexName === "NDWI") {
    bars = [
      { label: "Water", value: stats.water, color: "primary" },
      { label: "Land", value: stats.non_water, color: "info" },
    ];
  } else if (indexName === "NDBI") {
    bars = [
      { label: "Urban", value: stats.urban, color: "info" },
      { label: "Non-Urban", value: stats.non_urban, color: "success" },
    ];
  }
  return (
    <Stack gap={1}>
      {bars.map((b) => (
        <Box key={b.label}>
          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.25 }}>
            <Typography
              variant="caption"
              sx={{ color: `${b.color}.main`, fontWeight: 700 }}
            >
              {b.label}
            </Typography>
            <Typography
              variant="caption"
              sx={{ fontFamily: "monospace", color: "text.primary" }}
            >
              {(b.value * 100).toFixed(1)}%
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={b.value * 100}
            color={b.color}
            sx={{ height: 6, borderRadius: 3 }}
          />
        </Box>
      ))}
    </Stack>
  );
}
