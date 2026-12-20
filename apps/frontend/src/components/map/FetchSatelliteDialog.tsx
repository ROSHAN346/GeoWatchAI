"use client";

import { useMemo } from "react";
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  FormControl,
  FormHelperText,
  Grid,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Slider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SatelliteAltRoundedIcon from "@mui/icons-material/SatelliteAltRounded";
import CloudRoundedIcon from "@mui/icons-material/CloudRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";

const DATE_PRESETS = [
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "6M", days: 180 },
  { label: "1Y", days: 365 },
];

const MAX_RESULT_OPTIONS = [3, 5, 10, 15, 20];

export interface FetchSatelliteDialogProps {
  open: boolean;
  onClose: () => void;
  regions: any[];
  regionId: string;
  setRegionId: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  maxCloudCover: number;
  setMaxCloudCover: (v: number) => void;
  maxResults: number;
  setMaxResults: (v: number) => void;
  fetching: boolean;
  onFetch: () => void;
  onOpenAddRegion?: () => void;
}

export function FetchSatelliteDialog({
  open,
  onClose,
  regions,
  regionId,
  setRegionId,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  maxCloudCover,
  setMaxCloudCover,
  maxResults,
  setMaxResults,
  fetching,
  onFetch,
  onOpenAddRegion,
}: FetchSatelliteDialogProps) {
  const selectedRegion = useMemo(
    () => regions.find((r) => String(r.id) === String(regionId)) ?? null,
    [regions, regionId]
  );

  const daySpan = useMemo(() => {
    const s = new Date(startDate).getTime();
    const e = new Date(endDate).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return null;
    return Math.round((e - s) / 86_400_000);
  }, [startDate, endDate]);

  const cloudRating = useMemo(() => {
    if (maxCloudCover <= 10) return { label: "Ultra Clear", color: "success" as const };
    if (maxCloudCover <= 25) return { label: "Low Cloud", color: "primary" as const };
    if (maxCloudCover <= 50) return { label: "Moderate", color: "warning" as const };
    return { label: "Permissive", color: "error" as const };
  }, [maxCloudCover]);

  const applyDatePreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    setStartDate(start.toISOString().split("T")[0]);
    setEndDate(end.toISOString().split("T")[0]);
  };

  const canSubmit = Boolean(regionId) && daySpan !== null && !fetching;

  return (
    <Dialog
      open={open}
      onClose={fetching ? undefined : onClose}
      aria-labelledby="fetch-satellite-title"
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
      {/* Top gradient rail */}
      <Box
        sx={{
          height: 4,
          background:
            "linear-gradient(90deg, #10b981 0%, #06b6d4 70%, #3b82f6 100%)",
        }}
      />
      {fetching && (
        <LinearProgress color="success" sx={{ height: 3 }} />
      )}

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
            t.palette.mode === "dark"
              ? "linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(6,182,212,0.03) 100%)"
              : "linear-gradient(135deg, rgba(16,185,129,0.09) 0%, rgba(6,182,212,0.03) 100%)",
        }}
      >
        <Avatar
          aria-hidden="true"
          sx={{
            background: "linear-gradient(135deg, #10b981 0%, #06b6d4 100%)",
            color: "common.white",
            width: 46,
            height: 46,
            boxShadow: "0 6px 18px rgba(16,185,129,0.35)",
          }}
        >
          <SatelliteAltRoundedIcon />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Typography
              id="fetch-satellite-title"
              component="h2"
              variant="h6"
              sx={{ fontWeight: 800, lineHeight: 1.2 }}
            >
              Fetch Satellite Data
            </Typography>
            <Chip
              label="Step 2 of 3"
              size="small"
              color="success"
              variant="outlined"
              sx={{ height: 20, fontSize: "0.66rem", fontWeight: 700 }}
            />
          </Stack>
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", display: "block", mt: 0.35 }}
          >
            Query Copernicus Data Space for Sentinel-2 L2A multispectral scenes
          </Typography>
        </Box>
        <IconButton
          aria-label="Close fetch satellite dialog"
          onClick={onClose}
          disabled={fetching}
          size="small"
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: 3 }}>
        <Stack gap={2.5}>
          {/* Region Selector */}
          <Box>
            {regions.length === 0 ? (
              <Box
                sx={{
                  p: 2,
                  borderRadius: 2,
                  border: 1,
                  borderStyle: "dashed",
                  borderColor: "warning.main",
                  bgcolor: (t) => alpha(t.palette.warning.main, 0.08),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 2,
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  No regions created yet. Add one first to search imagery.
                </Typography>
                {onOpenAddRegion && (
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<AddRoundedIcon />}
                    onClick={onOpenAddRegion}
                  >
                    Add Region
                  </Button>
                )}
              </Box>
            ) : (
              <FormControl fullWidth required>
                <InputLabel id="fetch-region-label">Target Region</InputLabel>
                <Select
                  labelId="fetch-region-label"
                  id="fetch-region"
                  value={regionId}
                  label="Target Region"
                  onChange={(e) => setRegionId(String(e.target.value))}
                >
                  <MenuItem value="" disabled>
                    Select a monitoring region
                  </MenuItem>
                  {regions.map((r) => (
                    <MenuItem key={r.id} value={String(r.id)}>
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{ width: "100%", gap: 2 }}
                      >
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {r.name}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: "text.secondary", fontFamily: "monospace" }}
                        >
                          {Number(r.lat).toFixed(2)}°N, {Number(r.lng).toFixed(2)}°E
                        </Typography>
                      </Stack>
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>
                  Scene footprints intersecting this region will be returned
                </FormHelperText>
              </FormControl>
            )}

            {selectedRegion && (
              <Stack
                direction="row"
                alignItems="center"
                gap={1.25}
                sx={{
                  mt: 1.25,
                  px: 1.5,
                  py: 1,
                  borderRadius: 2,
                  border: 1,
                  borderColor: (t) => alpha(t.palette.success.main, 0.3),
                  bgcolor: (t) => alpha(t.palette.success.main, 0.06),
                }}
              >
                <PlaceRoundedIcon
                  sx={{ fontSize: 18, color: "success.main", flexShrink: 0 }}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    variant="caption"
                    sx={{ fontWeight: 700, color: "text.primary", display: "block" }}
                    noWrap
                  >
                    {selectedRegion.name}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: "text.secondary", fontFamily: "monospace", fontSize: "0.68rem" }}
                  >
                    {Number(selectedRegion.lat).toFixed(4)}°N ·{" "}
                    {Number(selectedRegion.lng).toFixed(4)}°E
                    {selectedRegion.area
                      ? ` · ${Number(selectedRegion.area).toLocaleString()} km²`
                      : ""}
                  </Typography>
                </Box>
                <Chip
                  label="AOI Active"
                  size="small"
                  color="success"
                  sx={{ height: 20, fontSize: "0.64rem", fontWeight: 700 }}
                />
              </Stack>
            )}
          </Box>

          {/* Acquisition Date Window */}
          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              border: 1,
              borderColor: "divider",
              bgcolor: (t) =>
                t.palette.mode === "dark"
                  ? "rgba(255,255,255,0.02)"
                  : "rgba(15,23,42,0.02)",
            }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "flex-start", sm: "center" }}
              justifyContent="space-between"
              gap={1.25}
              sx={{ mb: 2 }}
            >
              <Stack direction="row" alignItems="center" gap={0.75} sx={{ flexShrink: 0 }}>
                <CalendarMonthRoundedIcon
                  sx={{ fontSize: 17, color: "primary.main" }}
                />
                <Typography variant="body2" sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                  Acquisition Window
                </Typography>
                {daySpan !== null && (
                  <Chip
                    label={`${daySpan} days`}
                    size="small"
                    color="primary"
                    variant="outlined"
                    sx={{ height: 20, fontSize: "0.65rem", fontWeight: 700, flexShrink: 0 }}
                  />
                )}
              </Stack>
              <Stack direction="row" gap={0.6} flexWrap="wrap">
                {DATE_PRESETS.map((p) => (
                  <Chip
                    key={p.label}
                    label={p.label}
                    size="small"
                    clickable
                    color={daySpan === p.days ? "primary" : "default"}
                    variant={daySpan === p.days ? "filled" : "outlined"}
                    onClick={() => applyDatePreset(p.days)}
                    sx={{ height: 22, fontSize: "0.68rem", fontWeight: 700 }}
                  />
                ))}
              </Stack>
            </Stack>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                gap: 2,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  component="label"
                  htmlFor="fetch-start-date"
                  variant="caption"
                  sx={{
                    display: "block",
                    fontWeight: 700,
                    color: "text.secondary",
                    mb: 0.75,
                    fontSize: "0.72rem",
                  }}
                >
                  Start date
                </Typography>
                <TextField
                  id="fetch-start-date"
                  name="start_date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  fullWidth
                  size="small"
                  slotProps={{
                    htmlInput: {
                      max: endDate,
                      "aria-label": "Start date",
                    },
                  }}
                  sx={{
                    "& input": {
                      colorScheme: (t) => t.palette.mode,
                      fontFamily: "monospace",
                      fontSize: "0.82rem",
                    },
                  }}
                />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  component="label"
                  htmlFor="fetch-end-date"
                  variant="caption"
                  sx={{
                    display: "block",
                    fontWeight: 700,
                    color: "text.secondary",
                    mb: 0.75,
                    fontSize: "0.72rem",
                  }}
                >
                  End date
                </Typography>
                <TextField
                  id="fetch-end-date"
                  name="end_date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  fullWidth
                  size="small"
                  slotProps={{
                    htmlInput: {
                      min: startDate,
                      "aria-label": "End date",
                    },
                  }}
                  sx={{
                    "& input": {
                      colorScheme: (t) => t.palette.mode,
                      fontFamily: "monospace",
                      fontSize: "0.82rem",
                    },
                  }}
                />
              </Box>
            </Box>
          </Box>

          {/* Search Filters: Cloud Cover & Max Results */}
          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              border: 1,
              borderColor: "divider",
              bgcolor: (t) =>
                t.palette.mode === "dark"
                  ? "rgba(255,255,255,0.02)"
                  : "rgba(15,23,42,0.02)",
            }}
          >
            <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 1.5 }}>
              <FilterListRoundedIcon
                sx={{ fontSize: 17, color: "primary.main" }}
              />
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                Quality Filters
              </Typography>
            </Stack>

            <Stack gap={2}>
              {/* Cloud Cover Slider */}
              <Box>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ mb: 0.5 }}
                >
                  <Stack direction="row" alignItems="center" gap={0.75}>
                    <CloudRoundedIcon
                      sx={{ fontSize: 16, color: `${cloudRating.color}.main` }}
                    />
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      Max Cloud Cover
                    </Typography>
                  </Stack>
                  <Stack direction="row" alignItems="center" gap={0.75}>
                    <Chip
                      label={cloudRating.label}
                      size="small"
                      color={cloudRating.color}
                      variant="outlined"
                      sx={{ height: 19, fontSize: "0.64rem", fontWeight: 700 }}
                    />
                    <Typography
                      variant="body2"
                      sx={{ fontFamily: "monospace", fontWeight: 800, minWidth: 38, textAlign: "right" }}
                    >
                      ≤{maxCloudCover}%
                    </Typography>
                  </Stack>
                </Stack>
                <Slider
                  value={maxCloudCover}
                  min={0}
                  max={100}
                  step={5}
                  onChange={(_, v) => setMaxCloudCover(Number(v))}
                  color={cloudRating.color}
                  marks={[
                    { value: 0, label: "0%" },
                    { value: 20, label: "20%" },
                    { value: 50, label: "50%" },
                    { value: 100, label: "100%" },
                  ]}
                  sx={{
                    "& .MuiSlider-markLabel": {
                      fontSize: "0.66rem",
                      color: "text.disabled",
                    },
                  }}
                />
              </Box>

              {/* Max Results Chips */}
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                gap={1}
              >
                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                  Max Scenes to Fetch
                </Typography>
                <Stack direction="row" gap={0.75}>
                  {MAX_RESULT_OPTIONS.map((count) => (
                    <Chip
                      key={count}
                      label={count}
                      size="small"
                      clickable
                      color={maxResults === count ? "success" : "default"}
                      variant={maxResults === count ? "filled" : "outlined"}
                      onClick={() => setMaxResults(count)}
                      sx={{
                        minWidth: 36,
                        fontWeight: 700,
                        fontFamily: "monospace",
                      }}
                    />
                  ))}
                </Stack>
              </Stack>
            </Stack>
          </Box>

          {/* Query Spec Preview */}
          <Box
            sx={{
              p: 1.75,
              borderRadius: 2,
              border: 1,
              borderColor: (t) => alpha(t.palette.primary.main, 0.25),
              bgcolor: (t) =>
                alpha(t.palette.primary.main, t.palette.mode === "dark" ? 0.08 : 0.05),
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontWeight: 800,
                color: "primary.main",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                display: "block",
                mb: 1,
              }}
            >
              Copernicus Mission Summary
            </Typography>
            <Grid container spacing={1}>
              <Grid item xs={6} sm={3}>
                <SpecItem label="Mission" value="Sentinel-2" />
              </Grid>
              <Grid item xs={6} sm={3}>
                <SpecItem label="Resolution" value="10 m / px" />
              </Grid>
              <Grid item xs={6} sm={3}>
                <SpecItem label="Bands" value="B3·B4·B8·B11" />
              </Grid>
              <Grid item xs={6} sm={3}>
                <SpecItem label="Results" value={`Up to ${maxResults}`} />
              </Grid>
            </Grid>
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          py: 2,
          borderTop: 1,
          borderColor: "divider",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
        }}
      >
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {fetching
            ? "Querying Copernicus Data Space catalog…"
            : selectedRegion
            ? `Searching ${selectedRegion.name} · ≤${maxCloudCover}% cloud`
            : "Select a region to start searching"}
        </Typography>
        <Stack direction="row" gap={1}>
          <Button onClick={onClose} disabled={fetching}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="success"
            onClick={onFetch}
            disabled={!canSubmit}
            aria-busy={fetching}
            startIcon={
              fetching ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <SatelliteAltRoundedIcon />
              )
            }
          >
            {fetching ? "Searching…" : "Search & Fetch"}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

function SpecItem({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", fontSize: "0.62rem", display: "block" }}
      >
        {label}
      </Typography>
      <Typography
        variant="caption"
        sx={{
          color: "text.primary",
          fontWeight: 700,
          fontFamily: "monospace",
          fontSize: "0.72rem",
        }}
      >
        {value}
      </Typography>
    </Box>
  );
}
