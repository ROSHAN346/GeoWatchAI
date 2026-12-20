"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  AppBar as MuiAppBar,
  Toolbar,
  IconButton,
  Box,
  Stack,
  TextField,
  InputAdornment,
  Typography,
  Divider,
  Tooltip,
  Avatar,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  ListItemAvatar,
  Badge,
  Chip,
  Drawer,
  List,
  ListItem,
  ListItemText as MuiListItemText,
  Button,
} from "@mui/material";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import CircleRoundedIcon from "@mui/icons-material/CircleRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import AccountCircleRoundedIcon from "@mui/icons-material/AccountCircleRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import { useAuth } from "@/contexts/AuthContext";
import { useRegion } from "@/contexts/RegionContext";
import { useThemeMode } from "@/theme/ThemeRegistry";
import { api } from "@/lib/api";

interface TopBarProps {
  title?: string;
  onMenuClick: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const sevIcon = (sev: string) => {
  const color =
    sev === "CRITICAL"
      ? "error.main"
      : sev === "HIGH"
      ? "warning.dark"
      : sev === "MEDIUM"
      ? "warning.main"
      : "info.main";
  return <WarningAmberRoundedIcon fontSize="small" sx={{ color }} />;
};

export function TopBar({ title, onMenuClick }: TopBarProps) {
  const router = useRouter();
  const { user, logout, authDisabled } = useAuth();
  const { mode, toggle: toggleTheme } = useThemeMode();
  const { selectedRegion, regions, setSelectedRegion } = useRegion();
  const [regionAnchor, setRegionAnchor] = useState<HTMLElement | null>(null);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [userAnchor, setUserAnchor] = useState<HTMLElement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [alerts, setAlerts] = useState<any[]>([]);
  const regionRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.alerts
      .list()
      .then((data) => setAlerts(Array.isArray(data) ? data : []))
      .catch(() => setAlerts([]));
  }, []);

  const unreadAlerts = useMemo(() => alerts.filter((a) => !a.read), [alerts]);
  const recentAlerts = useMemo(
    () =>
      [...unreadAlerts]
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, 5),
    [unreadAlerts]
  );

  const filteredRegions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return regions;
    return regions.filter((r: any) => String(r.name).toLowerCase().includes(q));
  }, [regions, searchQuery]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (regionRef.current && !regionRef.current.contains(e.target as Node)) {
        setRegionAnchor(null);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifAnchor(null);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserAnchor(null);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <Toolbar
      sx={{
        minHeight: 64,
        px: { xs: 1.5, md: 2.5 },
        gap: 1,
      }}
    >
      {/* Mobile menu trigger */}
      <IconButton
        onClick={onMenuClick}
        edge="start"
        sx={{ display: { lg: "none" }, color: "text.primary" }}
        aria-label="open navigation"
      >
        <MenuRoundedIcon />
      </IconButton>

      {/* Title */}
      {title && (
        <Box sx={{ display: { xs: "none", md: "block" } }}>
          <Typography variant="h6" sx={{ fontWeight: 700, color: "text.primary" }}>
            {title}
          </Typography>
        </Box>
      )}

      <Box sx={{ flex: 1 }} />

      {/* Search — filters regions in the adjacent region selector */}
      <Box sx={{ display: { xs: "none", md: "flex" }, alignItems: "center" }}>
        <TextField
          id="navbar-region-search"
          name="regionSearch"
          size="small"
          placeholder="Search regions…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => setRegionAnchor(regionRef.current as HTMLElement)}
          slotProps={{
            htmlInput: { "aria-label": "Search regions" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon
                    aria-hidden="true"
                    sx={{ color: "text.secondary", fontSize: 18 }}
                  />
                </InputAdornment>
              ),
              sx: {
                bgcolor: (t) =>
                  t.palette.mode === "dark"
                    ? "rgba(255,255,255,0.04)"
                    : "rgba(0,0,0,0.04)",
                borderRadius: 2,
                fontSize: 14,
                width: { md: 220, lg: 320 },
              },
            },
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              "& fieldset": { borderColor: "divider" },
              "&:hover fieldset": { borderColor: "primary.light" },
              "&.Mui-focused fieldset": { borderColor: "primary.main" },
            },
          }}
        />
      </Box>

      {/* Region selector */}
      <Box ref={regionRef} sx={{ display: { xs: "none", sm: "flex" } }}>
        <Button
          aria-label="Select region"
          aria-haspopup="menu"
          aria-expanded={Boolean(regionAnchor)}
          onClick={(e) => setRegionAnchor(e.currentTarget)}
          endIcon={
            <KeyboardArrowDownRoundedIcon
              sx={{
                transform: regionAnchor ? "rotate(180deg)" : "none",
                transition: "transform 150ms",
                fontSize: 18,
              }}
            />
          }
          sx={{
            color: "text.primary",
            textTransform: "none",
            fontWeight: 600,
            borderRadius: 2,
            px: 1.5,
            py: 0.75,
            border: 1,
            borderColor: "divider",
            bgcolor: (t) =>
              t.palette.mode === "dark"
                ? "rgba(255,255,255,0.04)"
                : "rgba(0,0,0,0.04)",
            "&:hover": {
              borderColor: "primary.light",
              bgcolor: (t) =>
                t.palette.mode === "dark"
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(0,0,0,0.06)",
            },
            maxWidth: 180,
          }}
          startIcon={
            <PublicRoundedIcon sx={{ color: "primary.main", fontSize: 18 }} />
          }
        >
          <Typography
            variant="body2"
            noWrap
            sx={{ fontWeight: 600, color: "text.primary" }}
          >
            {selectedRegion?.name ?? "Select Region"}
          </Typography>
        </Button>
        <Menu
          anchorEl={regionAnchor}
          open={Boolean(regionAnchor)}
          onClose={() => {
            setRegionAnchor(null);
            setSearchQuery("");
          }}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{
            paper: {
              elevation: 8,
              sx: { mt: 1, minWidth: 240, borderRadius: 2 },
            },
          }}
        >
          <Box sx={{ px: 2, py: 1.2, borderBottom: 1, borderColor: "divider" }}>
            <Typography
              variant="caption"
              sx={{
                color: "text.secondary",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
              }}
            >
              {searchQuery ? `${filteredRegions.length} match(es)` : "Select Region"}
            </Typography>
          </Box>
          {filteredRegions.map((region: any) => {
            const isActive = selectedRegion?.id === region.id;
            return (
              <MenuItem
                key={region.id}
                onClick={() => {
                  setSelectedRegion(region);
                  setRegionAnchor(null);
                  setSearchQuery("");
                }}
                sx={{
                  py: 1,
                  px: 2,
                  bgcolor: isActive ? "action.selected" : "transparent",
                }}
              >
                <ListItemIcon sx={{ minWidth: 28 }}>
                  <CircleRoundedIcon
                    sx={{ fontSize: 10, color: "success.main" }}
                  />
                </ListItemIcon>
                <ListItemText
                  primary={region.name}
                  primaryTypographyProps={{
                    fontSize: 14,
                    fontWeight: isActive ? 700 : 500,
                  }}
                />
              </MenuItem>
            );
          })}
          {filteredRegions.length === 0 && (
            <MenuItem disabled sx={{ py: 1, px: 2 }}>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                No regions match “{searchQuery}”
              </Typography>
            </MenuItem>
          )}
        </Menu>
      </Box>

      {/* Theme toggle */}
      <Tooltip title={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}>
        <IconButton
          aria-label={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
          onClick={toggleTheme}
          sx={{ color: "text.primary" }}
        >
          {mode === "dark" ? (
            <LightModeRoundedIcon sx={{ color: "warning.main" }} />
          ) : (
            <DarkModeRoundedIcon sx={{ color: "primary.main" }} />
          )}
        </IconButton>
      </Tooltip>

      {/* Notifications */}
      <Box ref={notifRef} sx={{ display: { xs: "none", sm: "flex" } }}>
        <Tooltip title="Notifications">
          <IconButton
            aria-label={`Notifications${unreadAlerts.length ? `, ${unreadAlerts.length} unread` : ""}`}
            aria-haspopup="menu"
            aria-expanded={Boolean(notifAnchor)}
            onClick={(e) => setNotifAnchor(e.currentTarget)}
          >
            <Badge
              badgeContent={unreadAlerts.length || undefined}
              color="error"
              overlap="circular"
              sx={{
                "& .MuiBadge-badge": {
                  fontSize: 10,
                  fontWeight: 700,
                  minWidth: 18,
                  height: 18,
                  px: 0.5,
                },
              }}
            >
              <NotificationsRoundedIcon sx={{ color: "text.primary" }} />
            </Badge>
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={notifAnchor}
          open={Boolean(notifAnchor)}
          onClose={() => setNotifAnchor(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{
            paper: {
              elevation: 8,
              sx: { mt: 1, width: 360, borderRadius: 2 },
            },
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              px: 2,
              py: 1.4,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Notifications
            </Typography>
            <Chip
              label={unreadAlerts.length ? `${unreadAlerts.length} new` : "All read"}
              size="small"
              color={unreadAlerts.length ? "warning" : "success"}
              sx={{ height: 22, fontWeight: 700 }}
            />
          </Box>
          {recentAlerts.length > 0 ? (
            <List disablePadding>
              {recentAlerts.map((n) => (
                <ListItem
                  key={n.id}
                  onClick={() => {
                    setNotifAnchor(null);
                    router.push(`/alerts?focus=${n.id}`);
                  }}
                  sx={{
                    borderBottom: 1,
                    borderColor: "divider",
                    "&:last-child": { borderBottom: 0 },
                    "&:hover": { bgcolor: "action.hover" },
                    cursor: "pointer",
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 38 }}>
                    <Box
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: 1.5,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        bgcolor: (t) =>
                          t.palette.mode === "dark"
                            ? "rgba(255,255,255,0.06)"
                            : "rgba(0,0,0,0.06)",
                      }}
                    >
                      {sevIcon(n.severity)}
                    </Box>
                  </ListItemIcon>
                  <ListItemText
                    primary={n.type || n.title || "Alert"}
                    secondary={
                      <>
                        <Typography
                          variant="caption"
                          sx={{ display: "block", color: "text.secondary" }}
                        >
                          {n.message}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: "text.disabled", fontSize: "0.7rem" }}
                        >
                          {n.severity || "LOW"}
                        </Typography>
                      </>
                    }
                    primaryTypographyProps={{ fontSize: 14, fontWeight: 600 }}
                  />
                </ListItem>
              ))}
            </List>
          ) : (
            <Box sx={{ py: 3, textAlign: "center" }}>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                No unread notifications
              </Typography>
            </Box>
          )}
          <Box sx={{ borderTop: 1, borderColor: "divider" }}>
            <Button
              fullWidth
              sx={{ py: 1, fontWeight: 600 }}
              onClick={() => {
                setNotifAnchor(null);
                router.push("/alerts");
              }}
            >
              View all notifications
            </Button>
          </Box>
        </Menu>
      </Box>

      {/* User menu */}
      <Box ref={userRef}>
        <Tooltip title={user?.email ?? "Account"}>
          <IconButton
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={Boolean(userAnchor)}
            onClick={(e) => setUserAnchor(e.currentTarget)}
            sx={{ p: 0.5 }}
          >
            <Avatar
              aria-hidden="true"
              sx={{
                width: 34,
                height: 34,
                fontWeight: 700,
                fontSize: "0.85rem",
                background: "linear-gradient(135deg, #06b6d4 0%, #8b5cf6 100%)",
                color: "common.white",
              }}
            >
              {(user?.name ?? "U").charAt(0).toUpperCase()}
            </Avatar>
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={userAnchor}
          open={Boolean(userAnchor)}
          onClose={() => setUserAnchor(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{
            paper: { elevation: 8, sx: { mt: 1, minWidth: 220, borderRadius: 2 } },
          }}
        >
          <Box sx={{ px: 2, py: 1.4, borderBottom: 1, borderColor: "divider" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {user?.name ?? "User"}
            </Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {user?.email ?? "user@geowatch.ai"}
            </Typography>
            {authDisabled && (
              <Chip
                label="Guest mode · auth disabled"
                size="small"
                variant="outlined"
                color="warning"
                sx={{ mt: 0.75, height: 20, fontSize: "0.65rem", fontWeight: 700 }}
              />
            )}
          </Box>
          <MenuItem component="a" href="/settings" onClick={() => setUserAnchor(null)}>
            <ListItemIcon>
              <AccountCircleRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Profile" />
          </MenuItem>
          <MenuItem component="a" href="/settings" onClick={() => setUserAnchor(null)}>
            <ListItemIcon>
              <SettingsRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Settings" />
          </MenuItem>
          {!authDisabled && (
            <>
              <Divider />
              <MenuItem
                onClick={() => {
                  setUserAnchor(null);
                  logout();
                }}
                sx={{ color: "error.main" }}
              >
                <ListItemIcon sx={{ color: "error.main" }}>
                  <LogoutRoundedIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Sign out" />
              </MenuItem>
            </>
          )}
        </Menu>
      </Box>
    </Toolbar>
  );
}

// Re-export as Navbar for back-compat
export { TopBar as Navbar };
