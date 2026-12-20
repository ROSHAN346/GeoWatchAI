"use client";

import {
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  Grid,
  IconButton,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import GrassRoundedIcon from "@mui/icons-material/GrassRounded";
import WaterDropRoundedIcon from "@mui/icons-material/WaterDropRounded";
import LocationCityRoundedIcon from "@mui/icons-material/LocationCityRounded";
import ThermostatRoundedIcon from "@mui/icons-material/ThermostatRounded";
import OpacityRoundedIcon from "@mui/icons-material/OpacityRounded";
import WbSunnyRoundedIcon from "@mui/icons-material/WbSunnyRounded";
import DatasetRoundedIcon from "@mui/icons-material/DatasetRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";

export interface DetectResultDialogProps {
  result: any;
  onClose: () => void;
}

export function DetectResultDialog({
  result,
  onClose,
}: DetectResultDialogProps) {
  if (!result) return null;

  const severity = String(result.severity || "LOW").toUpperCase();
  const details = result.details || {};
  const wx = result.weather_context;

  const sevMeta: Record<
    string,
    { color: "error" | "warning" | "success"; hex: string; label: string }
  > = {
    CRITICAL: { color: "error", hex: "#f43f5e", label: "Critical" },
    HIGH: { color: "warning", hex: "#f97316", label: "High" },
    MEDIUM: { color: "warning", hex: "#f59e0b", label: "Medium" },
    LOW: { color: "success", hex: "#10b981", label: "Low" },
  };
  const meta = sevMeta[severity] || sevMeta.LOW;
  const rawScore = Number(result.severity_score ?? 0);
  const scorePct = Math.max(0, Math.min(100, rawScore <= 1 ? rawScore * 100 : rawScore));

  return (
    <Dialog
      open={Boolean(result)}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            overflow: "hidden",
            border: 1,
            borderColor: "divider",
            bgcolor: (t) =>
              t.palette.mode === "dark" ? "#0b1120" : "#ffffff",
          },
        },
      }}
    >
      <Box sx={{ height: 4, bgcolor: meta.hex }} />

      {/* Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 3,
          pt: 2.5,
          pb: 2,
          borderBottom: 1,
          borderColor: "divider",
          background: (t) =>
            `linear-gradient(135deg, ${alpha(
              meta.hex,
              t.palette.mode === "dark" ? 0.16 : 0.1
            )} 0%, transparent 100%)`,
        }}
      >
        <Avatar
          sx={{
            bgcolor: meta.hex,
            color: "common.white",
            width: 46,
            height: 46,
            boxShadow: `0 6px 18px ${alpha(meta.hex, 0.4)}`,
          }}
        >
          <WarningAmberRoundedIcon />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
              Change Detection Result
            </Typography>
            <Chip
              label={`${meta.label} Severity`}
              size="small"
              sx={{
                height: 20,
                fontSize: "0.66rem",
                fontWeight: 800,
                bgcolor: alpha(meta.hex, 0.18),
                color: meta.hex,
                border: 1,
                borderColor: alpha(meta.hex, 0.4),
              }}
            />
          </Stack>
          <Stack
            direction="row"
            alignItems="center"
            gap={0.5}
            sx={{ mt: 0.4, color: "text.secondary" }}
          >
            <Typography variant="caption" sx={{ fontFamily: "monospace" }}>
              {details.image_a_date || "Scene A"}
            </Typography>
            <ArrowForwardRoundedIcon sx={{ fontSize: 13 }} />
            <Typography variant="caption" sx={{ fontFamily: "monospace" }}>
              {details.image_b_date || "Scene B"}
            </Typography>
          </Stack>
        </Box>
        <IconButton aria-label="Close result dialog" onClick={onClose} size="small">
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: 3 }}>
        <Stack gap={2.25}>
          {/* KPI Summary Cards */}
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Card
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  borderColor: alpha(meta.hex, 0.45),
                  bgcolor: alpha(meta.hex, 0.08),
                  height: "100%",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                  }}
                >
                  Severity Score
                </Typography>
                <Stack
                  direction="row"
                  alignItems="baseline"
                  justifyContent="space-between"
                  sx={{ mt: 0.5, mb: 1 }}
                >
                  <Typography
                    variant="h4"
                    sx={{ fontWeight: 800, color: meta.hex }}
                  >
                    {meta.label}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ fontFamily: "monospace", fontWeight: 700 }}
                  >
                    {result.severity_score}
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={scorePct}
                  sx={{
                    height: 6,
                    borderRadius: 3,
                    bgcolor: alpha(meta.hex, 0.16),
                    "& .MuiLinearProgress-bar": {
                      bgcolor: meta.hex,
                      borderRadius: 3,
                    },
                  }}
                />
              </Card>
            </Grid>

            <Grid item xs={12} sm={6}>
              <Card
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                  }}
                >
                  Area Affected
                </Typography>
                <Box sx={{ mt: 0.5 }}>
                  <Typography
                    variant="h4"
                    sx={{ fontWeight: 800, color: "text.primary" }}
                  >
                    {details.areas_affected_km2 ?? 0}{" "}
                    <Typography
                      component="span"
                      variant="body2"
                      sx={{ color: "text.secondary", fontWeight: 600 }}
                    >
                      km²
                    </Typography>
                  </Typography>
                  <Chip
                    label={`${details.percent_changed ?? 0}% of region changed`}
                    size="small"
                    variant="outlined"
                    sx={{ mt: 0.75, height: 20, fontSize: "0.66rem", fontWeight: 700 }}
                  />
                </Box>
              </Card>
            </Grid>
          </Grid>

          {/* Spectral Index Shifts */}
          <Box>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 800,
                color: "text.secondary",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                display: "block",
                mb: 1,
              }}
            >
              Spectral Index Shifts
            </Typography>
            <Stack gap={1}>
              <ChangeBarRow
                icon={<GrassRoundedIcon sx={{ fontSize: 16 }} />}
                label="Vegetation (NDVI)"
                value={Number(result.vegetation_change ?? 0)}
                accent={
                  Number(result.vegetation_change ?? 0) < 0
                    ? "#f43f5e"
                    : "#10b981"
                }
              />
              <ChangeBarRow
                icon={<WaterDropRoundedIcon sx={{ fontSize: 16 }} />}
                label="Water (NDWI)"
                value={Number(result.water_change ?? 0)}
                accent={
                  Number(result.water_change ?? 0) < 0 ? "#f43f5e" : "#06b6d4"
                }
              />
              <ChangeBarRow
                icon={<LocationCityRoundedIcon sx={{ fontSize: 16 }} />}
                label="Urban (NDBI)"
                value={Number(result.urban_change ?? 0)}
                accent={
                  Number(result.urban_change ?? 0) > 0 ? "#8b5cf6" : "#10b981"
                }
              />
            </Stack>
          </Box>

          {/* Weather Context */}
          {wx && (
            <Card
              variant="outlined"
              aria-label="Weather context"
              sx={{
                p: 2,
                borderRadius: 2.5,
                borderColor: (t) => alpha(t.palette.primary.main, 0.35),
                bgcolor: (t) =>
                  alpha(
                    t.palette.primary.main,
                    t.palette.mode === "dark" ? 0.08 : 0.04
                  ),
              }}
            >
              <Typography
                component="h3"
                variant="caption"
                sx={{
                  fontWeight: 800,
                  color: "primary.main",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  display: "block",
                  mb: 1.25,
                }}
              >
                Weather Context
              </Typography>
              <Grid container spacing={1.25}>
                <Grid item xs={6} sm={3}>
                  <WxStat
                    icon={<ThermostatRoundedIcon sx={{ fontSize: 15 }} />}
                    label="Avg Temp"
                    value={`${wx.avg_temperature}°C`}
                  />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <WxStat
                    icon={<OpacityRoundedIcon sx={{ fontSize: 15 }} />}
                    label="Precip."
                    value={`${wx.total_precipitation} mm`}
                  />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <WxStat
                    icon={<WbSunnyRoundedIcon sx={{ fontSize: 15 }} />}
                    label="Drought"
                    value={String(wx.drought_index)}
                  />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <WxStat
                    icon={<DatasetRoundedIcon sx={{ fontSize: 15 }} />}
                    label="Records"
                    value={String(wx.records_count)}
                  />
                </Grid>
              </Grid>
              {wx.weather_impact && (
                <Typography
                  variant="body2"
                  sx={{
                    mt: 1.5,
                    pt: 1.25,
                    borderTop: 1,
                    borderColor: "divider",
                    color: "text.secondary",
                    fontStyle: "italic",
                    fontSize: "0.8rem",
                  }}
                >
                  {wx.weather_impact}
                </Typography>
              )}
            </Card>
          )}
        </Stack>
      </DialogContent>

      <DialogActions
        sx={{ px: 3, py: 2, borderTop: 1, borderColor: "divider" }}
      >
        <Button onClick={onClose} variant="contained">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function ChangeBarRow({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent: string;
}) {
  const barPct = Math.min(100, Math.max(4, Math.abs(value)));
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 2,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 0.75 }}
      >
        <Stack direction="row" alignItems="center" gap={0.75}>
          <Box sx={{ color: accent, display: "flex", alignItems: "center" }}>
            {icon}
          </Box>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {label}
          </Typography>
        </Stack>
        <Typography
          variant="body2"
          sx={{ fontWeight: 800, color: accent, fontFamily: "monospace" }}
        >
          {value > 0 ? "+" : ""}
          {value}%
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={barPct}
        sx={{
          height: 6,
          borderRadius: 3,
          bgcolor: alpha(accent, 0.14),
          "& .MuiLinearProgress-bar": {
            bgcolor: accent,
            borderRadius: 3,
          },
        }}
      />
    </Box>
  );
}

function WxStat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Box
      sx={{
        p: 1,
        borderRadius: 1.5,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: "primary.main", mb: 0.25 }}>
        {icon}
        <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.62rem" }}>
          {label}
        </Typography>
      </Stack>
      <Typography
        variant="body2"
        sx={{ fontWeight: 800, fontFamily: "monospace", fontSize: "0.82rem" }}
      >
        {value}
      </Typography>
    </Box>
  );
}
