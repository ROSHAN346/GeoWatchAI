"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Divider,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Tooltip,
  Avatar,
  Stack,
  Chip,
} from "@mui/material";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import ArticleRoundedIcon from "@mui/icons-material/ArticleRounded";
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import SatelliteAltRoundedIcon from "@mui/icons-material/SatelliteAltRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";

export const SIDEBAR_WIDTH = 264;
export const SIDEBAR_COLLAPSED_WIDTH = 80;

interface NavSection {
  label: string;
  items: {
    name: string;
    href: string;
    icon: React.ComponentType<{ fontSize?: "small" | "inherit" | "medium" | "large" }>;
    badgeKey?: "reports" | "alerts";
  }[];
}

const navSections: NavSection[] = [
  {
    label: "Monitoring",
    items: [
      { name: "Dashboard", href: "/dashboard", icon: DashboardRoundedIcon },
      { name: "Map View", href: "/map", icon: MapRoundedIcon },
    ],
  },
  {
    label: "Analysis",
    items: [
      { name: "Reports", href: "/reports", icon: ArticleRoundedIcon, badgeKey: "reports" },
      { name: "Satellite", href: "/map", icon: SatelliteAltRoundedIcon },
    ],
  },
  {
    label: "System",
    items: [
      { name: "Alerts", href: "/alerts", icon: NotificationsRoundedIcon, badgeKey: "alerts" },
      { name: "Settings", href: "/settings", icon: SettingsRoundedIcon },
    ],
  },
];

interface SidebarProps {
  mode: "permanent" | "temporary";
  collapsed: boolean;
  onToggleCollapse: () => void;
  onItemClick?: () => void;
}

export function Sidebar({ mode, collapsed, onToggleCollapse, onItemClick }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [hovered, setHovered] = useState(false);
  const [badgeCounts, setBadgeCounts] = useState<{ reports?: number; alerts?: number }>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.reports.list().catch(() => [] as any[]),
      api.alerts.list().catch(() => [] as any[]),
    ]).then(([reportsData, alertsData]) => {
      if (cancelled) return;
      const reports = Array.isArray(reportsData) ? reportsData : [];
      const alerts = Array.isArray(alertsData) ? alertsData : [];
      setBadgeCounts({
        reports: reports.length,
        alerts: alerts.filter((a: any) => !a.read).length,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isCollapsedView = mode === "permanent" && collapsed;

  const getBadge = (item: NavSection["items"][number]) =>
    item.badgeKey ? badgeCounts[item.badgeKey] : undefined;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Brand */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 2.25,
          py: 2,
          borderBottom: 1,
          borderColor: "divider",
          minHeight: 64,
        }}
      >
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(135deg, #06b6d4 0%, #10b981 100%)",
            boxShadow: "0 4px 20px rgba(6, 182, 212, 0.35)",
            color: "common.white",
          }}
        >
          <PublicRoundedIcon sx={{ fontSize: 22 }} />
        </Box>
        {!isCollapsedView && (
          <Stack spacing={-0.5}>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 800, color: "text.primary", lineHeight: 1.1 }}
            >
              GeoWatch
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: "primary.main",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
              }}
            >
              AI Platform
            </Typography>
          </Stack>
        )}
      </Box>

      {/* Nav */}
      <Box sx={{ flex: 1, overflowY: "auto", px: 1.25, py: 2 }}>
        {navSections.map((section) => (
          <Box key={section.label} sx={{ mb: 1.5 }}>
            {!isCollapsedView && (
              <Typography
                variant="caption"
                sx={{
                  display: "block",
                  px: 1.5,
                  pb: 0.75,
                  color: "text.secondary",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  fontSize: "0.68rem",
                }}
              >
                {section.label}
              </Typography>
            )}
            <List disablePadding sx={{ "& .MuiListItem-root": { mb: 0.25 } }}>
              {section.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                const Icon = item.icon;
                const badge = getBadge(item);
                const showBadge = badge !== undefined && badge > 0;

                const btn = (
                  <ListItemButton
                    onClick={() => onItemClick?.()}
                    component={Link}
                    href={item.href}
                    selected={isActive}
                    sx={{
                      borderRadius: 2,
                      px: 1.5,
                      py: 0.85,
                      minHeight: 40,
                      justifyContent: isCollapsedView ? "center" : "flex-start",
                      "&.Mui-selected": {
                        bgcolor: (t) =>
                          t.palette.mode === "dark"
                            ? "rgba(6,182,212,0.18)"
                            : "rgba(6,182,212,0.14)",
                        "&:hover": {
                          bgcolor: (t) =>
                            t.palette.mode === "dark"
                              ? "rgba(6,182,212,0.24)"
                              : "rgba(6,182,212,0.2)",
                        },
                        "& .MuiListItemIcon-root": { color: "primary.main" },
                        "& .MuiListItemText-primary": { color: "primary.main" },
                      },
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 0,
                        mr: isCollapsedView ? 0 : 1.5,
                        color: isActive ? "primary.main" : "text.secondary",
                      }}
                    >
                      <Icon fontSize="small" />
                    </ListItemIcon>
                    {!isCollapsedView && (
                      <ListItemText
                        primary={item.name}
                        primaryTypographyProps={{
                          fontSize: "0.875rem",
                          fontWeight: isActive ? 700 : 500,
                        }}
                      />
                    )}
                    {!isCollapsedView && showBadge && (
                      <Chip
                        label={badge}
                        size="small"
                        sx={{
                          height: 20,
                          bgcolor:
                            item.badgeKey === "alerts"
                              ? "error.main"
                              : (t) =>
                                  t.palette.mode === "dark"
                                    ? "rgba(6,182,212,0.22)"
                                    : "rgba(6,182,212,0.18)",
                          color: item.badgeKey === "alerts" ? "common.white" : "primary.main",
                          fontWeight: 700,
                          fontSize: "0.7rem",
                          "& .MuiChip-label": { px: 1 },
                        }}
                      />
                    )}
                  </ListItemButton>
                );

                return (
                  <ListItem key={item.name} disablePadding>
                    {isCollapsedView ? (
                      <Tooltip title={item.name} placement="right" arrow>
                        {btn}
                      </Tooltip>
                    ) : (
                      btn
                    )}
                  </ListItem>
                );
              })}
            </List>
          </Box>
        ))}
      </Box>

      <Divider />

      {/* User card */}
      {!isCollapsedView && (
        <Box sx={{ px: 2, py: 1.75 }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Avatar
              sx={{
                width: 36,
                height: 36,
                fontWeight: 700,
                background: "linear-gradient(135deg, #06b6d4 0%, #8b5cf6 100%)",
                color: "common.white",
                fontSize: "0.875rem",
              }}
            >
              {(user?.name ?? "U").charAt(0).toUpperCase()}
            </Avatar>
            <Stack sx={{ flex: 1, minWidth: 0 }}>
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, color: "text.primary" }}
                noWrap
              >
                {user?.name ?? "User"}
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
                {user?.email ?? "user@geowatch.ai"}
              </Typography>
            </Stack>
          </Stack>
        </Box>
      )}

      {/* Collapse toggle */}
      {mode === "permanent" && (
        <Box
          sx={{
            borderTop: 1,
            borderColor: "divider",
            display: "flex",
            justifyContent: isCollapsedView ? "center" : "flex-end",
            px: 1,
            py: 1,
            opacity: hovered || !isCollapsedView ? 1 : 0,
            transition: "opacity 200ms",
          }}
        >
          <Tooltip title={isCollapsedView ? "Expand" : "Collapse"} placement="right">
            <IconButton
              aria-label={isCollapsedView ? "Expand sidebar" : "Collapse sidebar"}
              onClick={onToggleCollapse}
              size="small"
            >
              {isCollapsedView ? (
                <ChevronRightRoundedIcon fontSize="small" />
              ) : (
                <ChevronLeftRoundedIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </Box>
  );
}
