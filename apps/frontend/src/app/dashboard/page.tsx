"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useRegion } from "@/contexts/RegionContext";
import { api } from "@/lib/api";
import { DashboardLayout } from "@/components/DashboardLayout";
import { FloatingWidget } from "@/components/FloatingWidget";
import { WorldClockWidget } from "@/components/WorldClockWidget";
import { WeatherWidget } from "@/components/WeatherWidget";
import { StatCard } from "@/components/StatCard";
import { TrendLineChart } from "@/components/Charts";
import { useToast } from "@/components/Toast";
import dynamic from "next/dynamic";
import {
  Box,
  Grid,
  Typography,
  Skeleton,
  Chip,
  Stack,
  Avatar,
} from "@mui/material";
import GrassRoundedIcon from "@mui/icons-material/GrassRounded";
import WaterDropRoundedIcon from "@mui/icons-material/WaterDropRounded";
import LocationCityRoundedIcon from "@mui/icons-material/LocationCityRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import ArticleRoundedIcon from "@mui/icons-material/ArticleRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";

const DynamicMapView = dynamic(
  () => import("@/components/MapView").then((m) => ({ default: m.MapView })),
  { ssr: false }
);

const severityColor = (sev: string) => {
  switch (sev) {
    case "CRITICAL":
      return "error.main";
    case "HIGH":
      return "warning.dark";
    case "MEDIUM":
      return "warning.main";
    default:
      return "success.main";
  }
};
const severityBg = (sev: string) => {
  switch (sev) {
    case "CRITICAL":
      return "error";
    case "HIGH":
      return "warning";
    case "MEDIUM":
      return "warning";
    default:
      return "success";
  }
};

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { regions } = useRegion();
  const [stats, setStats] = useState<any>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [recentChanges, setRecentChanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    const regionId = regions?.[0]?.id ? String(regions[0].id) : null;
    Promise.all([
      api.stats.get().catch(() => null),
      api.alerts.list().catch(() => []),
      regionId
        ? api.changes.history(regionId, 8).catch(() => ({ changes: [] }))
        : Promise.resolve({ changes: [] }),
    ]).then(([statsData, alertsData, changesData]) => {
      setStats(statsData);
      setAlerts(alertsData.slice(0, 4));
      setRecentChanges(changesData.changes?.slice(0, 6) || []);
      setLoading(false);
      setRefreshing(false);
    });
  };

  useEffect(() => {
    const t = setTimeout(() => loadData(), 0);
    const id = setInterval(() => loadData(true), 60_000);
    return () => {
      clearTimeout(t);
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regions]);

  const trendData = useMemo(() => {
    const fromApi: { date: string; changes: number }[] =
      stats?.monthlyTrend?.map((m: any) => ({
        date: new Date(m.month).toISOString().slice(0, 10),
        changes: Number(m.changes),
      })) ?? [];
    if (fromApi.length) {
      return fromApi.sort((a, b) => (a.date < b.date ? -1 : 1));
    }
    const buckets: Record<string, number> = {};
    for (const c of recentChanges) {
      const raw = c.detected_at || c.detectedAt || c.created_at;
      if (!raw) continue;
      const day = new Date(raw).toISOString().slice(0, 10);
      buckets[day] = (buckets[day] || 0) + 1;
    }
    return Object.entries(buckets)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([date, changes]) => ({ date, changes }));
  }, [recentChanges, stats]);

  const totalChanges = stats?.totalChanges ?? recentChanges.length;
  const activeAlertsCount = stats?.activeAlerts ?? alerts.length;
  const totalRegions = stats?.totalRegions ?? regions.length;
  const totalReports = stats?.totalReports ?? 0;

  const goToMapWithAction = (action: string) => router.push(`/map?action=${action}`);

  const handleMarkAlertRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await api.alerts.markRead(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
      toast("success", "Alert marked as read");
    } catch {
      toast("error", "Failed to mark alert as read");
    }
  };

  return (
    <DashboardLayout title="Dashboard">
      <Box sx={{ position: "relative", height: "100%", display: "flex", flexDirection: "column" }}>
        {/* Top: 4 StatCards + refresh */}
        <Box
          sx={{
            position: "relative",
            zIndex: 10,
            px: { xs: 1.5, md: 2.5 },
            pt: 1.25,
            pb: 1,
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ mb: 1 }}
          >
            <Box>
              <Typography
                variant="subtitle1"
                sx={{ fontWeight: 800, color: "text.primary", lineHeight: 1.15 }}
              >
                Overview
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.68rem" }}>
                Live geospatial monitoring summary
              </Typography>
            </Box>
            <Chip
              icon={
                <RefreshRoundedIcon
                  sx={{
                    fontSize: 14,
                    animation: refreshing ? "spin 1s linear infinite" : undefined,
                    "@keyframes spin": {
                      from: { transform: "rotate(0deg)" },
                      to: { transform: "rotate(360deg)" },
                    },
                  }}
                />
              }
              label={refreshing ? "Refreshing…" : "Live · 60s"}
              size="small"
              variant="outlined"
              color="primary"
              onClick={() => loadData(true)}
              sx={{ fontWeight: 700, cursor: "pointer", height: 24, fontSize: "0.68rem" }}
            />
          </Stack>

          <Grid container spacing={1.5}>
            <Grid item xs={6} md={3}>
              {loading ? (
                <Skeleton variant="rounded" height={78} />
              ) : (
                <Box sx={{ cursor: "pointer" }} onClick={() => router.push("/settings")}>
                  <StatCard
                    title="Regions"
                    value={totalRegions}
                    icon={PublicRoundedIcon}
                    accent="primary"
                  />
                </Box>
              )}
            </Grid>
            <Grid item xs={6} md={3}>
              {loading ? (
                <Skeleton variant="rounded" height={78} />
              ) : (
                <Box sx={{ cursor: "pointer" }} onClick={() => router.push("/alerts")}>
                  <StatCard
                    title="Active Alerts"
                    value={activeAlertsCount}
                    icon={NotificationsActiveRoundedIcon}
                    accent="error"
                    change={
                      activeAlertsCount > 0
                        ? `${activeAlertsCount} need attention`
                        : "All clear"
                    }
                    changeType={activeAlertsCount > 0 ? "negative" : "positive"}
                  />
                </Box>
              )}
            </Grid>
            <Grid item xs={6} md={3}>
              {loading ? (
                <Skeleton variant="rounded" height={78} />
              ) : (
                <Box
                  sx={{ cursor: "pointer" }}
                  onClick={() => goToMapWithAction("detect")}
                >
                  <StatCard
                    title="Changes Detected"
                    value={totalChanges}
                    icon={HistoryRoundedIcon}
                    accent="info"
                  />
                </Box>
              )}
            </Grid>
            <Grid item xs={6} md={3}>
              {loading ? (
                <Skeleton variant="rounded" height={78} />
              ) : (
                <Box sx={{ cursor: "pointer" }} onClick={() => router.push("/reports")}>
                  <StatCard
                    title="Reports"
                    value={totalReports}
                    icon={ArticleRoundedIcon}
                    accent="secondary"
                  />
                </Box>
              )}
            </Grid>
          </Grid>
        </Box>

        {/* Map + floating widgets */}
        <Box
          data-drag-container
          sx={{
            position: "relative",
            flex: 1,
            minHeight: { xs: 0, md: 320 },
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Box
            sx={{
              position: { xs: "relative", md: "absolute" },
              inset: 0,
              height: { xs: 340, md: "auto" },
              zIndex: 0,
            }}
          >
            <DynamicMapView center={[22.5, 79.0]} zoom={5} regions={regions} />
          </Box>

          <Box
            sx={{
              position: { xs: "relative", md: "absolute" },
              inset: { md: 0 },
              zIndex: 10,
              pointerEvents: "none",
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              alignItems: "stretch",
              gap: 1,
              p: 1.25,
            }}
          >
            <Box sx={floatingColumnSx}>
              <WeatherWidget embedded />
              <Box sx={{ flex: "1 1 auto", minHeight: 0 }} />
              <FloatingWidget
                title="Spectral Indices"
                icon={<GrassRoundedIcon sx={{ fontSize: 15 }} />}
                position="inline"
                headerAction={
                  <Chip
                    label={totalChanges > 0 ? `${totalChanges}` : "Pending"}
                    size="small"
                    color={totalChanges > 0 ? "success" : "default"}
                    variant={totalChanges > 0 ? "filled" : "outlined"}
                    sx={{ height: 18, fontSize: "0.6rem", fontWeight: 700 }}
                  />
                }
              >
                <Stack gap={0.65}>
                  <SpectralRow
                    icon={
                      <GrassRoundedIcon
                        sx={{ fontSize: 14, color: "success.main" }}
                      />
                    }
                    name="Vegetation (NDVI)"
                    meta="B04 + B08"
                    statusLabel={totalChanges > 0 ? "Ready" : "Pending"}
                    statusColor={totalChanges > 0 ? "success.main" : "warning.main"}
                    bg="rgba(16,185,129,0.06)"
                    onClick={() => goToMapWithAction("view_ndvi")}
                  />
                  <SpectralRow
                    icon={
                      <WaterDropRoundedIcon
                        sx={{ fontSize: 14, color: "primary.main" }}
                      />
                    }
                    name="Water (NDWI)"
                    meta="B03 + B08"
                    statusLabel={totalChanges > 0 ? "Ready" : "Pending"}
                    statusColor={totalChanges > 0 ? "primary.main" : "warning.main"}
                    bg="rgba(6,182,212,0.06)"
                    onClick={() => goToMapWithAction("view_ndwi")}
                  />
                  <SpectralRow
                    icon={
                      <LocationCityRoundedIcon
                        sx={{ fontSize: 14, color: "info.main" }}
                      />
                    }
                    name="Urban (NDBI)"
                    meta="B08 + B11"
                    statusLabel={totalChanges > 0 ? "Ready" : "Pending"}
                    statusColor={totalChanges > 0 ? "info.main" : "warning.main"}
                    bg="rgba(139,92,246,0.06)"
                    onClick={() => goToMapWithAction("view_ndbi")}
                  />
                  <Box
                    onClick={() => goToMapWithAction("fetch")}
                    sx={{
                      mt: 0.25,
                      py: 0.65,
                      px: 1,
                      borderRadius: 1.5,
                      border: 1,
                      borderStyle: "dashed",
                      borderColor: "primary.main",
                      color: "primary.main",
                      textAlign: "center",
                      cursor: "pointer",
                      fontWeight: 700,
                      fontSize: "0.64rem",
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                      transition: "all 150ms",
                      "&:hover": {
                        bgcolor: "primary.main",
                        color: "common.white",
                      },
                    }}
                  >
                    Fetch Satellite →
                  </Box>
                </Stack>
              </FloatingWidget>
              <FloatingWidget
                title="Recent Changes"
                icon={<CompareArrowsRoundedIcon sx={{ fontSize: 15 }} />}
                position="inline"
                defaultMinimized
                headerAction={
                  <Chip
                    label={totalChanges}
                    size="small"
                    color="info"
                    variant="outlined"
                    sx={{ height: 18, fontSize: "0.6rem", fontWeight: 700 }}
                  />
                }
              >
                <Stack gap={0.85}>
                  {trendData.length > 0 && (
                    <Box
                      sx={{
                        borderRadius: 1.5,
                        p: 1,
                        bgcolor: (t) =>
                          t.palette.mode === "dark"
                            ? "rgba(255,255,255,0.04)"
                            : "rgba(0,0,0,0.04)",
                      }}
                    >
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{ mb: 0.5 }}
                      >
                        <Stack direction="row" alignItems="center" gap={0.5}>
                          <TrendingUpRoundedIcon
                            sx={{ fontSize: 12, color: "success.main" }}
                          />
                          <Typography
                            variant="caption"
                            sx={{
                              color: "text.secondary",
                              fontWeight: 700,
                              fontSize: "0.6rem",
                              letterSpacing: "0.06em",
                              textTransform: "uppercase",
                            }}
                          >
                            {stats?.monthlyTrend?.length
                              ? "Monthly"
                              : "Daily"}
                          </Typography>
                        </Stack>
                        {stats?.monthlyTrend?.length ? (
                          <Chip
                            label={`${stats.monthlyTrend.length}m`}
                            size="small"
                            variant="outlined"
                            sx={{ height: 16, fontSize: "0.58rem" }}
                          />
                        ) : null}
                      </Stack>
                      <TrendLineChart data={trendData} />
                    </Box>
                  )}

                  {recentChanges.length > 0 ? (
                    <Stack gap={0.5}>
                      {recentChanges.map((change: any, i: number) => (
                        <Stack
                          key={change.id || i}
                          direction="row"
                          alignItems="center"
                          gap={1}
                          onClick={() =>
                            router.push(
                              `/map?action=view_change&id=${change.id ?? ""}`
                            )
                          }
                          sx={{
                            p: 0.75,
                            borderRadius: 1.5,
                            cursor: "pointer",
                            borderLeft: 2,
                            borderColor: severityColor(change.severity),
                            bgcolor: (t) =>
                              t.palette.mode === "dark"
                                ? "rgba(255,255,255,0.02)"
                                : "rgba(0,0,0,0.02)",
                            transition: "all 150ms",
                            "&:hover": {
                              bgcolor: "action.hover",
                              transform: "translateX(2px)",
                            },
                          }}
                        >
                          <Avatar
                            sx={{
                              width: 24,
                              height: 24,
                              bgcolor: `${severityBg(change.severity)}.main`,
                              color: "common.white",
                            }}
                          >
                            <CompareArrowsRoundedIcon sx={{ fontSize: 13 }} />
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Stack direction="row" alignItems="center" gap={0.5}>
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 700,
                                  fontSize: "0.66rem",
                                  color: severityColor(change.severity),
                                }}
                              >
                                {change.severity || "INFO"}
                              </Typography>
                              <Typography
                                variant="caption"
                                sx={{ color: "text.disabled", fontSize: "0.62rem" }}
                                noWrap
                              >
                                · {change.region_name ?? "Region"}
                              </Typography>
                            </Stack>
                            <Typography
                              variant="caption"
                              sx={{ color: "text.secondary", fontSize: "0.62rem" }}
                            >
                              Veg:{" "}
                              <Typography
                                component="span"
                                sx={{
                                  fontWeight: 700,
                                  fontSize: "0.62rem",
                                  color:
                                    (change.vegetation_change ?? 0) < 0
                                      ? "error.main"
                                      : "success.main",
                                }}
                              >
                                {(change.vegetation_change ?? 0) > 0 ? "+" : ""}
                                {change.vegetation_change ?? 0}%
                              </Typography>
                            </Typography>
                          </Box>
                          <ArrowForwardRoundedIcon
                            sx={{ fontSize: 12, color: "text.disabled" }}
                          />
                        </Stack>
                      ))}
                    </Stack>
                  ) : (
                    <Box
                      onClick={() => router.push("/map?action=fetch")}
                      sx={{
                        cursor: "pointer",
                        p: 1.25,
                        textAlign: "center",
                        color: "text.secondary",
                        borderRadius: 1.5,
                        border: 1,
                        borderStyle: "dashed",
                        borderColor: "primary.main",
                        transition: "all 150ms",
                        "&:hover": { borderColor: "primary.light" },
                      }}
                    >
                      <Typography variant="caption" sx={{ fontWeight: 600, display: "block" }}>
                        No changes yet
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: "primary.main", fontWeight: 700, fontSize: "0.64rem" }}
                      >
                        Fetch data →
                      </Typography>
                    </Box>
                  )}
                </Stack>
              </FloatingWidget>
            </Box>

            <Box sx={floatingColumnSx}>
              <WorldClockWidget embedded />
              <Box sx={{ flex: "1 1 auto", minHeight: 0 }} />
              <FloatingWidget
                title="Active Alerts"
                icon={<WarningAmberRoundedIcon sx={{ fontSize: 15 }} />}
                position="inline"
                headerAction={
                  <Chip
                    label={activeAlertsCount}
                    size="small"
                    color="error"
                    sx={{ height: 18, fontSize: "0.6rem", fontWeight: 700 }}
                  />
                }
              >
                {alerts.length > 0 ? (
                  <Stack gap={0.5}>
                    {alerts.map((alert: any, i: number) => (
                      <Stack
                        key={alert.id || i}
                        direction="row"
                        alignItems="center"
                        gap={0.85}
                        onClick={() => router.push(`/alerts?focus=${alert.id}`)}
                        sx={{
                          p: 0.75,
                          borderRadius: 1.5,
                          cursor: "pointer",
                          opacity: alert.read ? 0.55 : 1,
                          transition: "all 150ms",
                          "&:hover": {
                            bgcolor: "action.hover",
                            transform: "translateX(2px)",
                          },
                        }}
                      >
                        <Box
                          sx={{
                            width: 6,
                            height: 6,
                            borderRadius: "50%",
                            bgcolor: severityColor(alert.severity),
                            boxShadow: (t) =>
                              `0 0 8px ${t.palette[severityBg(alert.severity)].main}`,
                            flexShrink: 0,
                          }}
                        />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 700,
                              fontSize: "0.68rem",
                              color: "text.primary",
                              display: "block",
                              lineHeight: 1.2,
                            }}
                            noWrap
                          >
                            {alert.type || alert.title || "Alert"}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              color: "text.secondary",
                              fontSize: "0.6rem",
                              display: "block",
                              lineHeight: 1.2,
                            }}
                            noWrap
                          >
                            {alert.message}
                          </Typography>
                        </Box>
                        <Chip
                          label={alert.severity}
                          size="small"
                          sx={{
                            height: 17,
                            fontSize: "0.56rem",
                            fontWeight: 700,
                            bgcolor: (t) =>
                              t.palette[severityBg(alert.severity)].main,
                            color: "common.white",
                            "& .MuiChip-label": { px: 0.65 },
                          }}
                        />
                        {!alert.read && (
                          <Chip
                            label="✓"
                            size="small"
                            variant="outlined"
                            onClick={(e) => handleMarkAlertRead(alert.id, e)}
                            sx={{
                              height: 17,
                              minWidth: 22,
                              fontSize: "0.6rem",
                              cursor: "pointer",
                              fontWeight: 700,
                              borderColor: "primary.main",
                              color: "primary.main",
                              "& .MuiChip-label": { px: 0.5 },
                              "&:hover": {
                                bgcolor: "primary.main",
                                color: "common.white",
                              },
                            }}
                          />
                        )}
                      </Stack>
                    ))}
                    <Box
                      onClick={() => router.push("/alerts")}
                      sx={{
                        mt: 0.25,
                        py: 0.6,
                        px: 1,
                        borderRadius: 1.5,
                        color: "primary.main",
                        textAlign: "center",
                        cursor: "pointer",
                        fontWeight: 700,
                        fontSize: "0.64rem",
                        letterSpacing: "0.05em",
                        textTransform: "uppercase",
                        border: 1,
                        borderStyle: "dashed",
                        borderColor: "primary.main",
                        transition: "all 150ms",
                        "&:hover": { bgcolor: "primary.main", color: "common.white" },
                      }}
                    >
                      View all →
                    </Box>
                  </Stack>
                ) : (
                  <Box
                    onClick={() => router.push("/alerts")}
                    sx={{
                      cursor: "pointer",
                      py: 0.75,
                      textAlign: "center",
                      color: "text.secondary",
                      transition: "all 150ms",
                      "&:hover": { color: "primary.main" },
                    }}
                  >
                    <Avatar
                      sx={{
                        bgcolor: (t) =>
                          t.palette.mode === "dark"
                            ? "rgba(16,185,129,0.16)"
                            : "rgba(16,185,129,0.12)",
                        color: "success.main",
                        width: 34,
                        height: 34,
                        mx: "auto",
                        mb: 0.75,
                      }}
                    >
                      <WarningAmberRoundedIcon sx={{ fontSize: 18 }} />
                    </Avatar>
                    <Typography variant="caption" sx={{ fontWeight: 600, display: "block" }}>
                      No active alerts
                    </Typography>
                    <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 700, fontSize: "0.62rem" }}>
                      Alert center →
                    </Typography>
                  </Box>
                )}
              </FloatingWidget>
            </Box>
          </Box>
        </Box>
      </Box>
    </DashboardLayout>
  );
}

const floatingColumnSx = {
  width: { xs: "100%", md: 244 },
  maxWidth: "100%",
  display: "flex",
  flexDirection: "column",
  gap: 1,
  minHeight: 0,
  pointerEvents: "none",
} as const;

function SpectralRow({
  icon,
  name,
  meta,
  statusLabel,
  statusColor,
  bg,
  onClick,
}: {
  icon: React.ReactNode;
  name: string;
  meta: string;
  statusLabel: string;
  statusColor: string;
  bg: string;
  onClick?: () => void;
}) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={0.9}
      onClick={onClick}
      sx={{
        px: 0.9,
        py: 0.65,
        borderRadius: 1.5,
        bgcolor: bg,
        cursor: onClick ? "pointer" : "default",
        transition: "all 150ms",
        pointerEvents: "auto",
        "&:hover": onClick
          ? { transform: "translateX(2px)", filter: "brightness(1.08)" }
          : undefined,
      }}
    >
      <Box
        sx={{
          width: 24,
          height: 24,
          borderRadius: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
          flexShrink: 0,
        }}
      >
        {icon}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="caption"
          sx={{
            fontWeight: 700,
            fontSize: "0.7rem",
            color: "text.primary",
            display: "block",
            lineHeight: 1.15,
          }}
          noWrap
        >
          {name}
        </Typography>
        <Typography
          variant="caption"
          sx={{ color: "text.secondary", fontSize: "0.6rem", display: "block", lineHeight: 1.15 }}
          noWrap
        >
          {meta}
        </Typography>
      </Box>
      <Typography
        variant="caption"
        sx={{ fontWeight: 700, fontSize: "0.62rem", color: statusColor, letterSpacing: "0.03em", flexShrink: 0 }}
      >
        {statusLabel}
      </Typography>
    </Stack>
  );
}
