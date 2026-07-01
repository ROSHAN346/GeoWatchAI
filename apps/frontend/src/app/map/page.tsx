"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
// import { useAuth } from "@/contexts/AuthContext"; // TODO: use later when login is ready
import { api } from "@/lib/api";
// import { useRouter } from "next/navigation"; // TODO: use later when login is ready
import { DashboardLayout } from "@/components/DashboardLayout";
import { TimelineSlider } from "@/components/TimelineSlider";
import { useToast } from "@/components/Toast";
import { cn } from "@/lib/utils";
import {
  Layers,
  Filter,
  Download,
  Plus,
  X,
  ChevronUp,
  ChevronDown,
  Satellite,
  MapPin,
  BarChart3,
  Trash2,
  GitCompare,
  AlertTriangle,
} from "lucide-react";

const DynamicMapView = dynamic(
  () => import("@/components/MapView").then((m) => ({ default: m.MapView })),
  { ssr: false }
);

const isDownloaded = (img: any) => {
  if (!img.download_url) return false;
  if (img.download_url.startsWith("pending://")) return false;
  if (img.download_url.includes("copernicus.eu")) return false;
  if (img.download_url.includes("example.com")) return false;
  if (img.download_url.startsWith("file:///")) return true;
  if (img.download_url.includes("storage/uploads")) return true;
  if (img.download_url.includes("drive.google.com")) return true;
  return true;
};

export default function MapPage() {
  // const { user, loading: authLoading } = useAuth(); // TODO: use later when login is ready
  // const router = useRouter(); // TODO: use later when login is ready
  const { toast } = useToast();
  const [regions, setRegions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [newRegionName, setNewRegionName] = useState("");
  const [newRegionArea, setNewRegionArea] = useState("");
  const [newRegionLat, setNewRegionLat] = useState("28.6139");
  const [newRegionLng, setNewRegionLng] = useState("77.2090");
  const [creating, setCreating] = useState(false);
  const [showFetchModal, setShowFetchModal] = useState(false);
  const [fetchRegionId, setFetchRegionId] = useState("");
  const [fetchStartDate, setFetchStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 90);
    return d.toISOString().split("T")[0];
  });
  const [fetchEndDate, setFetchEndDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [fetching, setFetching] = useState(false);
  const [timeline, setTimeline] = useState<[number, number]>([
    new Date("2020-01-01").getTime(),
    new Date().getTime(),
  ]);
  const [layers, setLayers] = useState([
    { id: "vegetation", name: "Vegetation (NDVI)", active: false, color: "text-emerald-400", bg: "bg-emerald-400" },
    { id: "water", name: "Water (NDWI)", active: false, color: "text-cyan-400", bg: "bg-cyan-400" },
    { id: "urban", name: "Urban (NDBI)", active: false, color: "text-violet-400", bg: "bg-violet-400" },
  ]);
  const [satelliteImages, setSatelliteImages] = useState<any[]>([]);
  const [selectedImage, setSelectedImage] = useState<string>("");
  const [processingImage, setProcessingImage] = useState<string>("");
  const [downloadingImage, setDownloadingImage] = useState<string>("");
  const [processingIndices, setProcessingIndices] = useState<any>(null);
  const [selectedRegionId, setSelectedRegionId] = useState<string>("");
  const [showDetectModal, setShowDetectModal] = useState(false);
  const [detectImageA, setDetectImageA] = useState<string>("");
  const [detectImageB, setDetectImageB] = useState<string>("");
  const [detecting, setDetecting] = useState(false);
  const [detectResult, setDetectResult] = useState<any>(null);

  const loadRegions = () => {
    // if (user) { // TODO: use later when login is ready
      api.regions
        .list()
        .then((data) => {
          setRegions(
            data.map((r: any) => ({
              id: r.id,
              name: r.name,
              lat: Number(r.lat),
              lng: Number(r.lng),
              area: r.area || 0,
              geometry: r.geometry,
            }))
          );
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    // } // TODO: use later when login is ready
  };

  // TODO: use later when login is ready
  // useEffect(() => {
  //   if (!authLoading && !user) router.push("/login");
  // }, [user, authLoading, router]);

  useEffect(() => {
    loadRegions();
  }, []);

  const handleDeleteRegion = async (id: number, name: string) => {
    if (!confirm(`Delete region "${name}"?`)) return;
    try {
      await api.regions.delete(String(id));
      toast("success", `Region "${name}" deleted`);
      loadRegions();
    } catch {
      toast("error", "Failed to delete region");
    }
  };

  const toggleLayer = (id: string) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === id ? { ...l, active: !l.active } : { ...l, active: false }))
    );
  };

  const handleCreateRegion = async () => {
    if (!newRegionName.trim()) return;
    setCreating(true);
    try {
      const lat = parseFloat(newRegionLat);
      const lng = parseFloat(newRegionLng);
      const offset = 0.5;
      const coordinates = {
        type: "Polygon",
        coordinates: [
          [
            [lng - offset, lat - offset],
            [lng + offset, lat - offset],
            [lng + offset, lat + offset],
            [lng - offset, lat + offset],
            [lng - offset, lat - offset],
          ],
        ],
      };
      await api.regions.create({
        name: newRegionName,
        coordinates,
        area: newRegionArea ? parseFloat(newRegionArea) : undefined,
      });
      setShowCreateModal(false);
      setNewRegionName("");
      setNewRegionArea("");
      toast("success", "Region created successfully");
      loadRegions();
    } catch {
      toast("error", "Failed to create region");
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
        max_cloud_cover: 20,
        max_results: 5,
      });
      setShowFetchModal(false);
      toast("success", `Found ${result.count} satellite images`);

      const images = await api.satellite.list(fetchRegionId).catch(() => ({ images: [] }));
      setSatelliteImages(images.images || []);
    } catch {
      toast("error", "Failed to fetch satellite data");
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
      // Reload image list to get updated download_url
      const images = await api.satellite.list(String(regionId)).catch(() => ({ images: [] }));
      setSatelliteImages(images.images || []);
    } catch (err: any) {
      toast("error", `Download failed: ${err.message || err}`);
    } finally {
      setDownloadingImage("");
    }
  };

  const handleProcessImage = async (imageId: string) => {
    setProcessingImage(imageId);
    const startTime = performance.now();
    const startDate = new Date();
    console.log(`[Processing] Started at ${startDate.toLocaleTimeString()} — image: ${imageId}`);
    try {
      const result = await api.processing.indices({
        image_id: imageId,
        indices: ["NDVI", "NDWI", "NDBI"],
      });
      const endTime = performance.now();
      const elapsed = ((endTime - startTime) / 1000).toFixed(2);
      console.log(`[Processing] Completed at ${new Date().toLocaleTimeString()} — took ${elapsed}s`);
      setProcessingIndices(result);
      setSelectedImage(imageId);
      toast("success", `Indices computed in ${elapsed}s`);
    } catch {
      const endTime = performance.now();
      const elapsed = ((endTime - startTime) / 1000).toFixed(2);
      console.log(`[Processing] Failed after ${elapsed}s`);
      toast("error", "Failed to compute indices. Make sure the image is downloaded first.");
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

  // TODO: use later when login is ready
  // if (authLoading || !user) {
  //   return (
  //     <div className="flex items-center justify-center min-h-screen bg-background">
  //       <div className="flex flex-col items-center gap-4">
  //         <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center animate-pulse-glow">
  //           <MapPin className="w-6 h-6 text-white" />
  //         </div>
  //         <div className="text-sm text-muted-foreground">Loading map...</div>
  //       </div>
  //     </div>
  //   );
  // }

  const activeIndex = layers.find((l) => l.active);
  let mapOverlay: any = null;

  if (activeIndex && processingIndices && processingIndices.indices) {
    const indexNameMap: Record<string, string> = {
      vegetation: "NDVI",
      water: "NDWI",
      urban: "NDBI",
    };
    const targetIndexName = indexNameMap[activeIndex.id];
    const indexData = processingIndices.indices.find((idx: any) => idx.index_name === targetIndexName);
    
    if (indexData && indexData.tile_url && processingIndices.bounds) {
      const getTileUrl = (url: string) => {
        if (!url) return "";
        if (url.startsWith("http://") || url.startsWith("https://")) {
          const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
          if (driveMatch) {
            const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
            return `${apiBase}/process/tiles/${processingIndices.image_id}/${targetIndexName}/overview.png`;
          }
          return url;
        }
        const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
        return `${apiBase}${url}`;
      };
      
      mapOverlay = {
        url: getTileUrl(indexData.tile_url),
        bounds: processingIndices.bounds,
      };
    }
  }

  return (
    <DashboardLayout title="Map View">
      <div className="flex-1 flex overflow-hidden relative">
        {/* Map */}
        <div className="flex-1 relative z-0">
          <DynamicMapView regions={regions} center={[28.6139, 77.2090]} zoom={5} className="w-full h-full" overlay={mapOverlay} />

          {/* Action buttons */}
          <div className="absolute bottom-4 left-4 md:bottom-6 md:left-6 z-[1000] flex items-center gap-2">
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl glass-widget hover:bg-white/10 font-medium text-sm transition-all shadow-glow-sm"
            >
              <Plus className="w-4 h-4 text-cyan-400" /> Add Region
            </button>
            <button
              onClick={() => {
                const today = new Date();
                const start = new Date();
                start.setDate(today.getDate() - 90);
                setFetchStartDate(start.toISOString().split("T")[0]);
                setFetchEndDate(today.toISOString().split("T")[0]);
                setShowFetchModal(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl glass-widget hover:bg-white/10 font-medium text-sm transition-all shadow-glow-sm"
            >
              <Satellite className="w-4 h-4 text-emerald-400" /> Fetch Satellite
            </button>
            <button
              onClick={() => setShowDetectModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl glass-widget hover:bg-white/10 font-medium text-sm transition-all shadow-glow-sm"
            >
              <GitCompare className="w-4 h-4 text-amber-400" /> Detect Changes
            </button>
          </div>

          {/* Mobile panel toggle */}
          <button
            onClick={() => setShowPanel(!showPanel)}
            className="absolute bottom-4 right-4 md:hidden z-[1000] flex items-center gap-2 px-3 py-2 rounded-xl glass-widget text-sm font-medium"
          >
              <Layers className="w-4 h-4" /> Layers
              {showPanel ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>

          {/* Sidebar panel */}
          <div
            className={cn(
              "flex flex-col gap-4 overflow-y-auto transition-all duration-300 scrollbar-thin",
              "hidden md:flex md:w-72 md:p-4 md:border-l md:border-border md:bg-background/90 md:backdrop-blur-xl",
              showPanel && "!flex fixed bottom-0 left-0 right-0 z-[1000] max-h-[60vh] p-4 border-t border-border bg-background/95 backdrop-blur-xl rounded-t-2xl"
            )}
          >
            <button
              onClick={() => setShowPanel(false)}
              className="md:hidden self-end p-1.5 rounded-lg hover:bg-white/5"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>

            {/* Layers */}
            <div className="glass-card p-4 rounded-xl">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" /> Map Layers
              </h3>
              <div className="space-y-2">
                {layers.map((layer) => (
                  <button
                    key={layer.id}
                    onClick={() => toggleLayer(layer.id)}
                    className={cn(
                      "flex items-center gap-3 w-full px-3 py-2.5 rounded-xl transition-all",
                      layer.active ? "bg-white/[0.05] text-foreground" : "text-muted-foreground hover:bg-white/[0.03]"
                    )}
                  >
                    <div className={cn("w-2 h-2 rounded-full", layer.active ? layer.bg : "bg-white/10")} />
                    <span className="text-sm flex-1 text-left">{layer.name}</span>
                    <div className={cn(
                      "w-9 h-5 rounded-full transition-colors relative",
                      layer.active ? "bg-cyan-500" : "bg-white/10"
                    )}>
                      <div className={cn(
                        "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform shadow-sm",
                        layer.active ? "left-[18px]" : "left-0.5"
                      )} />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Regions */}
            <div className="glass-card p-4 rounded-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-cyan-400" /> Regions
                </h3>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="p-1 rounded-md hover:bg-white/[0.05] transition-all"
                  title="Add region"
                >
                  <Plus className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              </div>
              <div className="flex gap-2">
                <select
                  value={selectedRegionId}
                  onChange={(e) => setSelectedRegionId(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] text-xs text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
                >
                  <option value="">Select region</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    if (!selectedRegionId) return;
                    const r = regions.find((r) => r.id === Number(selectedRegionId));
                    if (r) {
                      handleDeleteRegion(r.id, r.name);
                      setSelectedRegionId("");
                    }
                  }}
                  disabled={!selectedRegionId}
                  className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-30 disabled:hover:bg-rose-500/10 transition-all"
                  title="Delete selected region"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                </button>
              </div>
            </div>

            {/* Satellite Images */}
            <div className="glass-card p-4 rounded-xl">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Satellite className="w-4 h-4 text-emerald-400" /> Satellite Images
              </h3>
              {satelliteImages.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto scrollbar-thin">
                  {satelliteImages.map((img: any) => (
                    <div
                      key={img.image_id}
                      className={cn(
                        "flex items-center gap-2 p-2 rounded-lg transition-all cursor-pointer",
                        selectedImage === img.image_id
                          ? "bg-emerald-500/10 border border-emerald-500/20"
                          : "bg-white/[0.02] hover:bg-white/[0.04] border border-transparent"
                      )}
                      onClick={() => setSelectedImage(img.image_id)}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-foreground truncate">{img.image_id}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {img.date} | {img.cloud_cover}% cloud
                        </div>
                      </div>
                      {isDownloaded(img) ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleProcessImage(img.image_id);
                          }}
                          disabled={processingImage === img.image_id}
                          className="px-2 py-1 rounded-md bg-cyan-500/10 text-cyan-400 text-[10px] font-medium hover:bg-cyan-500/20 disabled:opacity-50 transition-all"
                        >
                          {processingImage === img.image_id ? (
                            <div className="w-3 h-3 border border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
                          ) : "Process"}
                        </button>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownloadImage(img.image_id, img.region_id);
                          }}
                          disabled={downloadingImage === img.image_id}
                          className="px-2 py-1 rounded-md bg-emerald-500/10 text-emerald-400 text-[10px] font-medium hover:bg-emerald-500/20 disabled:opacity-50 transition-all flex items-center gap-1"
                        >
                          {downloadingImage === img.image_id ? (
                            <div className="w-3 h-3 border border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin" />
                          ) : (
                            <>
                              <Download className="w-3 h-3" /> Download
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No images fetched. Use "Fetch Satellite" to search.</p>
              )}
            </div>

            {/* Processing Results */}
            {processingIndices && (
              <div className="glass-card p-4 rounded-xl">
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-400" /> Index Results
                </h3>
                <div className="space-y-3">
                  {processingIndices.indices?.map((idx: any) => (
                    <div key={idx.index_name} className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                      <div className="flex items-center justify-between mb-2">
                        <span className={cn(
                          "text-xs font-semibold",
                          idx.index_name === "NDVI" && "text-emerald-400",
                          idx.index_name === "NDWI" && "text-cyan-400",
                          idx.index_name === "NDBI" && "text-violet-400"
                        )}>
                          {idx.index_name === "NDVI" && "🌿 "}
                          {idx.index_name === "NDWI" && "💧 "}
                          {idx.index_name === "NDBI" && "🏙 "}
                          {idx.index_name}
                        </span>
                        {idx.tile_url && (
                          <a
                            href={idx.tile_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-cyan-400 hover:underline"
                          >
                            View Tile
                          </a>
                        )}
                      </div>

                      {idx.values && (
                        <div className="grid grid-cols-3 gap-1 text-[10px] mb-2">
                          <div className="text-muted-foreground">Min: <span className="text-foreground">{idx.values.min?.toFixed(3)}</span></div>
                          <div className="text-muted-foreground">Max: <span className="text-foreground">{idx.values.max?.toFixed(3)}</span></div>
                          <div className="text-muted-foreground">Mean: <span className="text-foreground">{idx.values.mean?.toFixed(3)}</span></div>
                        </div>
                      )}

                      {idx.statistics && idx.index_name === "NDVI" && (
                        <div className="space-y-1.5 mt-2 pt-2 border-t border-white/[0.04]">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-emerald-400">Healthy Vegetation</span>
                            <span className="text-foreground font-medium">{(idx.statistics.healthy_vegetation * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${idx.statistics.healthy_vegetation * 100}%` }} />
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-amber-400">Stressed Vegetation</span>
                            <span className="text-foreground font-medium">{(idx.statistics.stressed * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-amber-500" style={{ width: `${idx.statistics.stressed * 100}%` }} />
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-orange-400">Bare Soil / No Vegetation</span>
                            <span className="text-foreground font-medium">{(idx.statistics.bare_soil * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-orange-500" style={{ width: `${idx.statistics.bare_soil * 100}%` }} />
                          </div>
                        </div>
                      )}

                      {idx.statistics && idx.index_name === "NDWI" && (
                        <div className="space-y-1.5 mt-2 pt-2 border-t border-white/[0.04]">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-cyan-400">Water Bodies</span>
                            <span className="text-foreground font-medium">{(idx.statistics.water * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-cyan-500" style={{ width: `${idx.statistics.water * 100}%` }} />
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-slate-400">Land / Non-Water</span>
                            <span className="text-foreground font-medium">{(idx.statistics.non_water * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-slate-500" style={{ width: `${idx.statistics.non_water * 100}%` }} />
                          </div>
                        </div>
                      )}

                      {idx.statistics && idx.index_name === "NDBI" && (
                        <div className="space-y-1.5 mt-2 pt-2 border-t border-white/[0.04]">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-violet-400">Urban / Built-up</span>
                            <span className="text-foreground font-medium">{(idx.statistics.urban * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-violet-500" style={{ width: `${idx.statistics.urban * 100}%` }} />
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-emerald-400">Non-Urban</span>
                            <span className="text-foreground font-medium">{(idx.statistics.non_urban * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${idx.statistics.non_urban * 100}%` }} />
                          </div>
                        </div>
                      )}

                      {idx.error && (
                        <div className="text-[10px] text-rose-400 mt-1">{idx.error}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Filters */}
            <div className="glass-card p-4 rounded-xl">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Filter className="w-4 h-4 text-cyan-400" /> Filters
              </h3>
              <div>
                <label className="text-xs text-muted-foreground">Severity</label>
                <select className="w-full mt-1.5 px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all">
                  <option value="all">All Severity</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>

            {/* Timeline */}
            <div className="glass-card p-4 rounded-xl">
              <TimelineSlider
                startDate="2020-01-01"
                endDate={new Date().toISOString().split("T")[0]}
                value={timeline}
                onChange={setTimeline}
              />
            </div>

            {/* Export */}
            <div className="mt-auto">
              <button className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/10 text-cyan-400 font-medium hover:from-cyan-500/30 hover:to-emerald-500/20 transition-all border border-cyan-500/20">
                <Download className="w-4 h-4" /> Export Map Data
              </button>
            </div>
          </div>
        </div>

      {/* Create Region Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-card p-6 w-full max-w-md space-y-5 animate-scale-in rounded-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/10 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-cyan-400" />
                </div>
                <h2 className="text-lg font-bold text-foreground">Add New Region</h2>
              </div>
              <button onClick={() => setShowCreateModal(false)} className="p-1.5 rounded-lg hover:bg-white/5">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Region Name</label>
              <input
                value={newRegionName}
                onChange={(e) => setNewRegionName(e.target.value)}
                placeholder="e.g. Western Ghats"
                className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground">Latitude</label>
                <input
                  value={newRegionLat}
                  onChange={(e) => setNewRegionLat(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Longitude</label>
                <input
                  value={newRegionLng}
                  onChange={(e) => setNewRegionLng(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Area (km²)</label>
              <input
                value={newRegionArea}
                onChange={(e) => setNewRegionArea(e.target.value)}
                placeholder="Optional"
                className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
              />
            </div>
            <button
              onClick={handleCreateRegion}
              disabled={!newRegionName.trim() || creating}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-white font-semibold hover:from-cyan-600 hover:to-emerald-600 disabled:opacity-50 transition-all shadow-glow-cyan"
            >
              {creating ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <><Plus className="w-4 h-4" /> Create Region</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Detect Changes Modal */}
      {showDetectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-card p-6 w-full max-w-md space-y-5 animate-scale-in rounded-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 flex items-center justify-center">
                  <GitCompare className="w-5 h-5 text-amber-400" />
                </div>
                <h2 className="text-lg font-bold text-foreground">Detect Changes</h2>
              </div>
              <button onClick={() => setShowDetectModal(false)} className="p-1.5 rounded-lg hover:bg-white/5">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Compare two satellite images to detect environmental changes. Both images must be processed first.
            </p>
            <div>
              <label className="text-sm font-medium text-foreground">Region</label>
              <select
                value={selectedRegionId}
                onChange={(e) => setSelectedRegionId(e.target.value)}
                className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
              >
                <option value="">Select a region</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Image A (Before)</label>
              <select
                value={detectImageA}
                onChange={(e) => setDetectImageA(e.target.value)}
                className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
              >
                <option value="">Select earlier image</option>
                {satelliteImages.map((img) => (
                  <option key={img.image_id} value={img.image_id}>{img.image_id} ({img.date})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Image B (After)</label>
              <select
                value={detectImageB}
                onChange={(e) => setDetectImageB(e.target.value)}
                className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
              >
                <option value="">Select later image</option>
                {satelliteImages.map((img) => (
                  <option key={img.image_id} value={img.image_id}>{img.image_id} ({img.date})</option>
                ))}
              </select>
            </div>
            <button
              onClick={handleDetectChanges}
              disabled={!detectImageA || !detectImageB || !selectedRegionId || detecting}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 transition-all shadow-glow-amber"
            >
              {detecting ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <><GitCompare className="w-4 h-4" /> Detect Changes</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Detect Changes Result Modal */}
      {detectResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-card p-6 w-full max-w-lg space-y-5 animate-scale-in rounded-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center",
                  detectResult.severity === "CRITICAL" && "bg-gradient-to-br from-red-500/30 to-red-600/20",
                  detectResult.severity === "HIGH" && "bg-gradient-to-br from-orange-500/30 to-orange-600/20",
                  detectResult.severity === "MEDIUM" && "bg-gradient-to-br from-amber-500/30 to-amber-600/20",
                  detectResult.severity === "LOW" && "bg-gradient-to-br from-emerald-500/30 to-emerald-600/20",
                )}>
                  <AlertTriangle className={cn(
                    "w-5 h-5",
                    detectResult.severity === "CRITICAL" && "text-red-400",
                    detectResult.severity === "HIGH" && "text-orange-400",
                    detectResult.severity === "MEDIUM" && "text-amber-400",
                    detectResult.severity === "LOW" && "text-emerald-400",
                  )} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">Change Detection Result</h2>
                  <p className="text-xs text-muted-foreground">
                    {detectResult.details?.image_a_date} → {detectResult.details?.image_b_date}
                  </p>
                </div>
              </div>
              <button onClick={() => setDetectResult(null)} className="p-1.5 rounded-lg hover:bg-white/5">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className={cn(
                "p-3 rounded-xl border",
                detectResult.severity === "CRITICAL" && "border-red-500/30 bg-red-500/5",
                detectResult.severity === "HIGH" && "border-orange-500/30 bg-orange-500/5",
                detectResult.severity === "MEDIUM" && "border-amber-500/30 bg-amber-500/5",
                detectResult.severity === "LOW" && "border-emerald-500/30 bg-emerald-500/5",
              )}>
                <div className="text-xs text-muted-foreground">Severity</div>
                <div className={cn(
                  "text-lg font-bold",
                  detectResult.severity === "CRITICAL" && "text-red-400",
                  detectResult.severity === "HIGH" && "text-orange-400",
                  detectResult.severity === "MEDIUM" && "text-amber-400",
                  detectResult.severity === "LOW" && "text-emerald-400",
                )}>
                  {detectResult.severity}
                </div>
                <div className="text-[10px] text-muted-foreground">Score: {detectResult.severity_score}</div>
              </div>
              <div className="p-3 rounded-xl border border-white/[0.06] bg-white/[0.02]">
                <div className="text-xs text-muted-foreground">Area Affected</div>
                <div className="text-lg font-bold text-foreground">{detectResult.details?.areas_affected_km2} km²</div>
                <div className="text-[10px] text-muted-foreground">{detectResult.details?.percent_changed}% changed</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02]">
                <span className="text-xs text-muted-foreground">Vegetation Change</span>
                <span className={cn("text-sm font-semibold", detectResult.vegetation_change < 0 ? "text-rose-400" : "text-emerald-400")}>
                  {detectResult.vegetation_change > 0 ? "+" : ""}{detectResult.vegetation_change}%
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02]">
                <span className="text-xs text-muted-foreground">Water Change</span>
                <span className={cn("text-sm font-semibold", detectResult.water_change < 0 ? "text-rose-400" : "text-cyan-400")}>
                  {detectResult.water_change > 0 ? "+" : ""}{detectResult.water_change}%
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02]">
                <span className="text-xs text-muted-foreground">Urban Change</span>
                <span className={cn("text-sm font-semibold", detectResult.urban_change > 0 ? "text-violet-400" : "text-emerald-400")}>
                  {detectResult.urban_change > 0 ? "+" : ""}{detectResult.urban_change}%
                </span>
              </div>
            </div>

            {detectResult.weather_context && (
              <div className="p-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5">
                <div className="text-xs font-semibold text-cyan-400 mb-2">Weather Context</div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="text-muted-foreground">Avg Temp: <span className="text-foreground">{detectResult.weather_context.avg_temperature}°C</span></div>
                  <div className="text-muted-foreground">Precipitation: <span className="text-foreground">{detectResult.weather_context.total_precipitation} mm</span></div>
                  <div className="text-muted-foreground">Drought Index: <span className="text-foreground">{detectResult.weather_context.drought_index}</span></div>
                  <div className="text-muted-foreground">Records: <span className="text-foreground">{detectResult.weather_context.records_count}</span></div>
                </div>
                {detectResult.weather_context.weather_impact && (
                  <p className="text-[11px] text-cyan-300 mt-2 italic">{detectResult.weather_context.weather_impact}</p>
                )}
              </div>
            )}

            <button
              onClick={() => setDetectResult(null)}
              className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.06] text-sm font-medium transition-all"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Fetch Satellite Modal */}
      {showFetchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-card p-6 w-full max-w-md space-y-5 animate-scale-in rounded-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/10 flex items-center justify-center">
                  <Satellite className="w-5 h-5 text-emerald-400" />
                </div>
                <h2 className="text-lg font-bold text-foreground">Fetch Satellite Data</h2>
              </div>
              <button onClick={() => setShowFetchModal(false)} className="p-1.5 rounded-lg hover:bg-white/5">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Region</label>
              <select
                value={fetchRegionId}
                onChange={(e) => setFetchRegionId(e.target.value)}
                className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
              >
                <option value="">Select a region</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground">Start Date</label>
                <input
                  type="date"
                  value={fetchStartDate}
                  onChange={(e) => setFetchStartDate(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">End Date</label>
                <input
                  type="date"
                  value={fetchEndDate}
                  onChange={(e) => setFetchEndDate(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground focus:outline-none focus:border-cyan-500/40 transition-all"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Searches Copernicus Data Space for Sentinel-2 imagery matching your criteria.
            </p>
            <button
              onClick={handleFetchSatellite}
              disabled={!fetchRegionId || fetching}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-semibold hover:from-emerald-600 hover:to-cyan-600 disabled:opacity-50 transition-all shadow-glow-emerald"
            >
              {fetching ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <><Satellite className="w-4 h-4" /> Search & Fetch</>
              )}
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
