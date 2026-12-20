"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useToast } from "@/components/Toast";
import {
  Box,
  Stack,
  Typography,
  Button,
  Chip,
  ToggleButton,
  ToggleButtonGroup,
  Skeleton,
  Avatar,
  Card,
  CardContent,
  IconButton,
  Tooltip,
} from "@mui/material";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";
import DeleteRoundedIcon from "@mui/icons-material/DeleteRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { AlertCard } from "@/components/AlertCard";

type Filter = "all" | "critical" | "high" | "medium" | "low";

const sevMeta = {
  CRITICAL: { color: "error", bg: "error" },
  HIGH: { color: "warning", bg: "warning" },
  MEDIUM: { color: "warning", bg: "warning" },
  LOW: { color: "info", bg: "info" },
} as const;

export default function AlertsPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout title="Alerts">
          <Box sx={{ p: 3 }}>
            <Skeleton variant="text" width={200} height={40} />
            <Skeleton variant="rounded" height={120} />
          </Box>
        </DashboardLayout>
      }
    >
      <AlertsContent />
    </Suspense>
  );
}

function AlertsContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const focusId = searchParams.get("focus");
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<Filter>("all");
  const [highlightedId, setHighlightedId] = useState<string | null>(focusId);

  useEffect(() => {
    api.alerts
      .list()
      .then((data) => {
        setAlerts(data);
        // Pre-select filter matching the focused alert so it's visible
        if (focusId) {
          const match = data.find((a: any) => String(a.id) === String(focusId));
          if (match?.severity) {
            setActiveFilter(match.severity.toLowerCase() as Filter);
          }
          // Scroll highlighted into view
          setTimeout(() => {
            const el = document.getElementById(`alert-${focusId}`);
            if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 250);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [focusId]);

  const filteredAlerts = useMemo(
    () =>
      alerts.filter(
        (a) =>
          activeFilter === "all" || a.severity?.toLowerCase() === activeFilter
      ),
    [alerts, activeFilter]
  );

  const unreadCount = alerts.filter((a) => !a.read).length;

  const counts = useMemo(
    () => ({
      all: alerts.length,
      critical: alerts.filter((a) => a.severity === "CRITICAL").length,
      high: alerts.filter((a) => a.severity === "HIGH").length,
      medium: alerts.filter((a) => a.severity === "MEDIUM").length,
      low: alerts.filter((a) => a.severity === "LOW").length,
    }),
    [alerts]
  );

  const markAsRead = async (id: string) => {
    try {
      await api.alerts.markRead(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
      toast("success", "Alert marked as read");
    } catch {
      toast("error", "Failed to mark alert as read");
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.alerts.markAllRead();
      setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
      toast("success", "All alerts marked as read");
    } catch {
      toast("error", "Failed to mark alerts");
    }
  };

  const deleteAlert = async (id: string) => {
    try {
      await api.alerts.delete(id);
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      toast("success", "Alert deleted");
    } catch {
      toast("error", "Failed to delete alert");
    }
  };

  return (
    <DashboardLayout title="Alerts">
      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          p: { xs: 2, md: 3 },
        }}
      >
        {/* Header */}
        <Stack
          direction={{ xs: "column", sm: "row" }}
          alignItems={{ sm: "center" }}
          justifyContent="space-between"
          spacing={2}
          sx={{ mb: 3 }}
        >
          <Stack direction="row" alignItems="center" gap={2}>
            <Avatar
              sx={{
                width: 48,
                height: 48,
                background:
                  "linear-gradient(135deg, rgba(244,63,94,0.2) 0%, rgba(245,158,11,0.12) 100%)",
                color: "error.main",
              }}
            >
              <NotificationsActiveRoundedIcon />
            </Avatar>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 800, color: "text.primary" }}>
                Alert Center
              </Typography>
              <Stack direction="row" gap={1} alignItems="center" sx={{ mt: 0.5 }}>
                {unreadCount > 0 && (
                  <Chip
                    label={`${unreadCount} unread`}
                    size="small"
                    color="error"
                    sx={{ fontWeight: 700, height: 22 }}
                  />
                )}
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  Real-time change-detection notifications
                </Typography>
              </Stack>
            </Box>
          </Stack>
          <Button
            variant="outlined"
            startIcon={<DoneAllRoundedIcon />}
            disabled={unreadCount === 0}
            onClick={markAllAsRead}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            Mark all read
          </Button>
        </Stack>

        {/* Filters */}
        <ToggleButtonGroup
          value={activeFilter}
          exclusive
          onChange={(_, v) => v && setActiveFilter(v)}
          sx={{
            mb: 3,
            flexWrap: "wrap",
            gap: 0.5,
            "& .MuiToggleButton-root": {
              border: 1,
              borderColor: "divider",
              borderRadius: 999,
              px: 1.75,
              py: 0.5,
              textTransform: "none",
              fontWeight: 700,
              fontSize: "0.78rem",
              color: "text.secondary",
              "&.Mui-selected": {
                bgcolor: "primary.main",
                color: "common.white",
                borderColor: "primary.main",
                "&:hover": { bgcolor: "primary.dark" },
              },
            },
          }}
        >
          <ToggleButton value="all">
            All <Chip label={counts.all} size="small" sx={{ ml: 1, height: 18, fontWeight: 700 }} />
          </ToggleButton>
          <ToggleButton value="critical" sx={{ "&.Mui-selected": { bgcolor: "error.main !important", borderColor: "error.main !important" } }}>
            Critical <Chip label={counts.critical} size="small" sx={{ ml: 1, height: 18, fontWeight: 700 }} />
          </ToggleButton>
          <ToggleButton value="high" sx={{ "&.Mui-selected": { bgcolor: "warning.dark !important", borderColor: "warning.dark !important" } }}>
            High <Chip label={counts.high} size="small" sx={{ ml: 1, height: 18, fontWeight: 700 }} />
          </ToggleButton>
          <ToggleButton value="medium" sx={{ "&.Mui-selected": { bgcolor: "warning.main !important", borderColor: "warning.main !important" } }}>
            Medium <Chip label={counts.medium} size="small" sx={{ ml: 1, height: 18, fontWeight: 700 }} />
          </ToggleButton>
          <ToggleButton value="low" sx={{ "&.Mui-selected": { bgcolor: "success.main !important", borderColor: "success.main !important" } }}>
            Low <Chip label={counts.low} size="small" sx={{ ml: 1, height: 18, fontWeight: 700 }} />
          </ToggleButton>
        </ToggleButtonGroup>

        {/* List */}
        {loading ? (
          <Stack gap={1.5}>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} variant="rounded" height={84} />
            ))}
          </Stack>
        ) : (
          <Stack gap={1.5}>
            {filteredAlerts.map((alert) => {
              const isFocused = String(alert.id) === String(highlightedId);
              return (
              <Box
                key={alert.id}
                id={`alert-${alert.id}`}
                sx={{
                  position: "relative",
                  borderRadius: 2,
                  outline: isFocused ? "2px solid" : "0",
                  outlineColor: "primary.main",
                  outlineOffset: "2px",
                  animation: isFocused
                    ? "alertHighlight 2s ease-out infinite"
                    : undefined,
                  "@keyframes alertHighlight": {
                    "0%, 100%": { boxShadow: "0 0 0 0 rgba(6,182,212,0)" },
                    "50%": { boxShadow: "0 0 0 8px rgba(6,182,212,0.25)" },
                  },
                  transition: "all 200ms",
                }}
                onClick={() => isFocused && setHighlightedId(null)}
              >
                <AlertCard
                  severity={alert.severity}
                  title={alert.type || "Alert"}
                  message={alert.message}
                  timestamp={formatDate(alert.created_at)}
                  read={alert.read}
                  onMarkRead={() => markAsRead(alert.id)}
                />
                <Tooltip title="Delete">
                  <IconButton
                    size="small"
                    aria-label={`Delete alert: ${alert.message || alert.type || "alert"}`}
                    onClick={() => deleteAlert(alert.id)}
                    sx={{
                      position: "absolute",
                      top: 10,
                      right: 10,
                      color: "text.disabled",
                      "&:hover": { color: "error.main", bgcolor: "action.hover" },
                    }}
                  >
                    <DeleteRoundedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
              );
            })}
            {filteredAlerts.length === 0 && (
              <Card
                variant="outlined"
                sx={{ border: 1, borderColor: "divider", borderStyle: "dashed" }}
              >
                <CardContent sx={{ textAlign: "center", py: 6 }}>
                  <Avatar
                    sx={{
                      width: 56,
                      height: 56,
                      mx: "auto",
                      bgcolor: "background.default",
                      color: "text.secondary",
                      mb: 2,
                    }}
                  >
                    <WarningAmberRoundedIcon fontSize="medium" />
                  </Avatar>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "text.primary" }}>
                    No alerts found
                  </Typography>
                  <Typography variant="caption" sx={{ color: "text.secondary" }}>
                    All clear in this category
                  </Typography>
                </CardContent>
              </Card>
            )}
          </Stack>
        )}
      </Box>
    </DashboardLayout>
  );
}
