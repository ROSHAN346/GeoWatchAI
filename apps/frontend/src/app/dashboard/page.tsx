"use client";

import { useEffect, useState } from "react";
// import { useAuth } from "@/contexts/AuthContext"; // TODO: use later when login is ready
import { useRegion } from "@/contexts/RegionContext";
import { api } from "@/lib/api";
// import { useRouter } from "next/navigation"; // TODO: use later when login is ready
import { DashboardLayout } from "@/components/DashboardLayout";
import { FloatingWidget } from "@/components/FloatingWidget";
import { WorldClockWidget } from "@/components/WorldClockWidget";
import { WeatherWidget } from "@/components/WeatherWidget";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";
import { Globe, AlertTriangle, Leaf, Droplets, Building2, GitCompare } from "lucide-react";

const DynamicMapView = dynamic(
  () => import("@/components/MapView").then((m) => ({ default: m.MapView })),
  { ssr: false }
);

export default function DashboardPage() {
  // const { user, loading: authLoading } = useAuth(); // TODO: use later when login is ready
  const { regions } = useRegion();
  // const router = useRouter(); // TODO: use later when login is ready
  const [stats, setStats] = useState<any>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [indices, setIndices] = useState<any[]>([]);
  const [recentChanges, setRecentChanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // TODO: use later when login is ready
  // useEffect(() => {
  //   if (!authLoading && !user) {
  //     router.push("/login");
  //   }
  // }, [user, authLoading, router]);

  useEffect(() => {
    // if (user) { // TODO: use later when login is ready
      const regionId = regions?.[0]?.id ? String(regions[0].id) : null;
      Promise.all([
        api.stats.get().catch(() => null),
        api.alerts.list().catch(() => []),
        regionId ? api.changes.history(regionId, 5).catch(() => ({ changes: [] })) : Promise.resolve({ changes: [] }),
      ]).then(([statsData, alertsData, changesData]) => {
        setStats(statsData);
        setAlerts(alertsData.slice(0, 3));
        setRecentChanges(changesData.changes?.slice(0, 5) || []);
        setLoading(false);
      });
    // } // TODO: use later when login is ready
  }, [regions]);

  // TODO: use later when login is ready
  // if (authLoading || !user) {
  //   return (
  //     <div className="flex items-center justify-center min-h-screen bg-[#030712]">
  //       <div className="flex flex-col items-center gap-4">
  //         <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center animate-pulse-glow">
  //           <Globe className="w-6 h-6 text-white" />
  //         </div>
  //         <div className="text-sm text-muted-foreground">Loading GeoWatch...</div>
  //       </div>
  //     </div>
  //   );
  // }

  return (
    <DashboardLayout>
      {/* Map takes full area behind content */}
      <div className="absolute inset-0 z-0">
        <DynamicMapView
          center={[22.5, 79.0]}
          zoom={5}
          regions={regions}
        />
      </div>

      {/* Floating Widgets */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {/* Top-Left: Weather for selected region */}
        <WeatherWidget />

        {/* Top-Right: World Clock */}
        <WorldClockWidget />

        {/* Bottom-Left: Spectral Index Summary */}
        <FloatingWidget
          title="Spectral Indices"
          icon={<Leaf className="w-4 h-4" />}
          position="bl"
        >
          <div className="space-y-3">
            {indices.length > 0 ? (
              <>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-emerald-500/5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <Leaf className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground">Vegetation (NDVI)</div>
                    <div className="text-xs text-muted-foreground">
                      {indices.length} images processed
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-emerald-400">
                      {indices[0]?.bands?.[3] ? "Available" : "Pending"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-cyan-500/5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center">
                    <Droplets className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground">Water (NDWI)</div>
                    <div className="text-xs text-muted-foreground">
                      B03 + B08 bands
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-cyan-400">Ready</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-violet-500/5">
                  <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
                    <Building2 className="w-4 h-4 text-violet-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground">Urban (NDBI)</div>
                    <div className="text-xs text-muted-foreground">
                      B08 + B11 bands
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-violet-400">Ready</div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-emerald-500/5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <Leaf className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground">Vegetation (NDVI)</div>
                    <div className="text-xs text-muted-foreground">Fetch satellite data to compute</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-cyan-500/5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center">
                    <Droplets className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground">Water (NDWI)</div>
                    <div className="text-xs text-muted-foreground">Fetch satellite data to compute</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-violet-500/5">
                  <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
                    <Building2 className="w-4 h-4 text-violet-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground">Urban (NDBI)</div>
                    <div className="text-xs text-muted-foreground">Fetch satellite data to compute</div>
                  </div>
                </div>
              </>
            )}
          </div>
        </FloatingWidget>

        {/* Bottom-Right: Alerts */}
        <FloatingWidget
          title="Active Alerts"
          icon={<AlertTriangle className="w-4 h-4" />}
          position="br"
          headerAction={
            <span className="badge badge-rose">{alerts.length || 0}</span>
          }
        >
          <div className="space-y-2">
            {alerts.length > 0 ? alerts.map((alert: any, i: number) => (
              <div key={alert.id || i} className="flex items-start gap-3 p-2 rounded-lg hover:bg-white/[0.03] transition-colors">
                <div className={cn(
                  "w-2 h-2 rounded-full mt-1.5 shrink-0",
                  alert.severity === "CRITICAL" && "bg-rose-400",
                  alert.severity === "HIGH" && "bg-orange-400",
                  alert.severity === "MEDIUM" && "bg-amber-400",
                  alert.severity === "LOW" && "bg-emerald-400"
                )} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground">{alert.type || "Alert"}</div>
                  <div className="text-xs text-muted-foreground truncate">{alert.message}</div>
                </div>
              </div>
            )) : (
              <div className="text-center py-4 text-sm text-muted-foreground">
                No active alerts
              </div>
            )}
          </div>
        </FloatingWidget>

        {/* Bottom-Center: Recent Changes */}
        <FloatingWidget
          title="Recent Changes"
          icon={<GitCompare className="w-4 h-4" />}
          position="bc"
        >
          <div className="space-y-2 min-w-[220px]">
            {recentChanges.length > 0 ? recentChanges.map((change: any, i: number) => (
              <div key={change.id || i} className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/[0.03] transition-colors">
                <div className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                  change.severity === "CRITICAL" && "bg-rose-500/10",
                  change.severity === "HIGH" && "bg-orange-500/10",
                  change.severity === "MEDIUM" && "bg-amber-500/10",
                  change.severity === "LOW" && "bg-emerald-500/10",
                )}>
                  <GitCompare className={cn(
                    "w-4 h-4",
                    change.severity === "CRITICAL" && "text-rose-400",
                    change.severity === "HIGH" && "text-orange-400",
                    change.severity === "MEDIUM" && "text-amber-400",
                    change.severity === "LOW" && "text-emerald-400",
                  )} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{change.severity}</span>
                    <span className="text-[10px] text-muted-foreground">{change.region_name}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Veg: <span className={change.vegetation_change < 0 ? "text-rose-400" : "text-emerald-400"}>
                      {change.vegetation_change > 0 ? "+" : ""}{change.vegetation_change}%
                    </span>
                  </div>
                </div>
              </div>
            )) : (
              <div className="text-center py-4 text-sm text-muted-foreground">
                No changes detected yet
              </div>
            )}
          </div>
        </FloatingWidget>
      </div>
    </DashboardLayout>
  );
}
