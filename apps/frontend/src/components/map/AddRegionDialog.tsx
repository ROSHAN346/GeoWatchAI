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
  IconButton,
  InputAdornment,
  LinearProgress,
  Slider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import RadarRoundedIcon from "@mui/icons-material/RadarRounded";
import SquareFootRoundedIcon from "@mui/icons-material/SquareFootRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";

const REGION_PRESETS = [
  { name: "Western Ghats", lat: "14.5204", lng: "74.9300", radius: "60" },
  { name: "Delhi NCR", lat: "28.6139", lng: "77.2090", radius: "45" },
  { name: "Sundarbans", lat: "21.9497", lng: "89.1833", radius: "55" },
  { name: "Chilika Lake", lat: "19.7186", lng: "85.3240", radius: "35" },
  { name: "Mumbai Coast", lat: "19.0760", lng: "72.8777", radius: "30" },
];

export interface AddRegionDialogProps {
  open: boolean;
  onClose: () => void;
  name: string;
  setName: (v: string) => void;
  lat: string;
  setLat: (v: string) => void;
  lng: string;
  setLng: (v: string) => void;
  radius: string;
  setRadius: (v: string) => void;
  area: string;
  setArea: (v: string) => void;
  creating: boolean;
  onCreate: () => void;
  mapCenter?: [number, number];
}

export function AddRegionDialog({
  open,
  onClose,
  name,
  setName,
  lat,
  setLat,
  lng,
  setLng,
  radius,
  setRadius,
  area,
  setArea,
  creating,
  onCreate,
  mapCenter = [22.5, 79.0],
}: AddRegionDialogProps) {
  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);
  const radiusNum = parseFloat(radius);

  const validLat = Number.isFinite(latNum) && latNum >= -90 && latNum <= 90;
  const validLng = Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180;
  const validRadius =
    Number.isFinite(radiusNum) && radiusNum >= 1 && radiusNum <= 500;
  const canSubmit =
    name.trim().length > 0 && validLat && validLng && validRadius && !creating;

  const geometry = useMemo(() => {
    const r = validRadius ? radiusNum : 50;
    const estArea = Math.PI * r * r;
    const perimeter = 2 * Math.PI * r;
    const latDeg = r / 111.32;
    const lngDeg =
      validLat && Math.abs(latNum) < 89
        ? r / (111.32 * Math.cos((latNum * Math.PI) / 180))
        : r / 111.32;
    const previewR = Math.max(18, Math.min(72, 18 + (Math.sqrt(r) / Math.sqrt(500)) * 54));
    return { r, estArea, perimeter, latDeg, lngDeg, previewR };
  }, [radiusNum, validRadius, validLat, latNum]);

  const formatCoord = (val: number, pos: string, neg: string) => {
    if (!Number.isFinite(val)) return "—";
    return `${Math.abs(val).toFixed(4)}° ${val >= 0 ? pos : neg}`;
  };

  return (
    <Dialog
      open={open}
      onClose={creating ? undefined : onClose}
      aria-labelledby="create-region-title"
      maxWidth="md"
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
      {/* Top gradient bar */}
      <Box
        sx={{
          height: 4,
          background:
            "linear-gradient(90deg, #06b6d4 0%, #10b981 60%, #8b5cf6 100%)",
        }}
      />
      {creating && <LinearProgress sx={{ height: 2 }} />}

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
              ? "linear-gradient(135deg, rgba(6,182,212,0.1) 0%, rgba(16,185,129,0.03) 100%)"
              : "linear-gradient(135deg, rgba(6,182,212,0.08) 0%, rgba(16,185,129,0.03) 100%)",
        }}
      >
        <Avatar
          aria-hidden="true"
          sx={{
            background: "linear-gradient(135deg, #06b6d4 0%, #10b981 100%)",
            color: "common.white",
            width: 46,
            height: 46,
            boxShadow: "0 6px 18px rgba(6,182,212,0.35)",
          }}
        >
          <PlaceRoundedIcon />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Typography
              id="create-region-title"
              component="h2"
              variant="h6"
              sx={{ fontWeight: 800, lineHeight: 1.2 }}
            >
              Add New Region
            </Typography>
            <Chip
              label="Step 1 of 3"
              size="small"
              color="primary"
              variant="outlined"
              sx={{ height: 20, fontSize: "0.66rem", fontWeight: 700 }}
            />
          </Stack>
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", display: "block", mt: 0.35 }}
          >
            Define a 64-point circular GeoJSON polygon for satellite monitoring &amp; change detection
          </Typography>
        </Box>
        <IconButton
          aria-label="Close add region dialog"
          onClick={onClose}
          disabled={creating}
          size="small"
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: 3 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.35fr) minmax(0, 1fr)" },
            gap: 3,
            alignItems: "stretch",
          }}
        >
          {/* Left: Form Inputs */}
          <Box sx={{ minWidth: 0 }}>
            <Stack gap={2}>
              {/* Quick Presets */}
              <Box>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  flexWrap="wrap"
                  gap={1}
                  sx={{ mb: 1 }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: 700,
                      color: "text.secondary",
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                    }}
                  >
                    Quick Presets
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<MyLocationRoundedIcon sx={{ fontSize: 14 }} />}
                    onClick={() => {
                      setLat(mapCenter[0].toFixed(4));
                      setLng(mapCenter[1].toFixed(4));
                    }}
                    sx={{ fontSize: "0.7rem", py: 0.25, px: 1 }}
                  >
                    Use map center
                  </Button>
                </Stack>
                <Stack direction="row" gap={0.75} flexWrap="wrap">
                  {REGION_PRESETS.map((preset) => {
                    const active =
                      name === preset.name &&
                      lat === preset.lat &&
                      lng === preset.lng;
                    return (
                      <Chip
                        key={preset.name}
                        label={preset.name}
                        size="small"
                        clickable
                        color={active ? "primary" : "default"}
                        variant={active ? "filled" : "outlined"}
                        onClick={() => {
                          setName(preset.name);
                          setLat(preset.lat);
                          setLng(preset.lng);
                          setRadius(preset.radius);
                        }}
                        sx={{ fontWeight: 600, fontSize: "0.72rem" }}
                      />
                    );
                  })}
                </Stack>
              </Box>

              {/* Region Name */}
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  component="label"
                  htmlFor="region-name"
                  variant="caption"
                  sx={{
                    display: "block",
                    fontWeight: 700,
                    color: "text.secondary",
                    mb: 0.75,
                    fontSize: "0.72rem",
                  }}
                >
                  Region name *
                </Typography>
                <TextField
                  id="region-name"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Western Ghats Reserve"
                  fullWidth
                  size="small"
                  autoFocus
                  required
                  helperText="Give this monitoring zone a descriptive label"
                />
              </Box>

              {/* Coordinates */}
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
                    htmlFor="region-latitude"
                    variant="caption"
                    sx={{
                      display: "block",
                      fontWeight: 700,
                      color: "text.secondary",
                      mb: 0.75,
                      fontSize: "0.72rem",
                    }}
                  >
                    Latitude
                  </Typography>
                  <TextField
                    id="region-latitude"
                    name="latitude"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    fullWidth
                    size="small"
                    error={lat.length > 0 && !validLat}
                    helperText={
                      lat.length > 0 && !validLat
                        ? "Must be between -90 and 90"
                        : "Decimal degrees (N/S)"
                    }
                    slotProps={{
                      htmlInput: { step: "any", "aria-label": "Latitude" },
                      input: {
                        endAdornment: (
                          <InputAdornment position="end">°N</InputAdornment>
                        ),
                      },
                    }}
                    sx={{
                      "& input": { fontFamily: "monospace", fontSize: "0.84rem" },
                    }}
                  />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    component="label"
                    htmlFor="region-longitude"
                    variant="caption"
                    sx={{
                      display: "block",
                      fontWeight: 700,
                      color: "text.secondary",
                      mb: 0.75,
                      fontSize: "0.72rem",
                    }}
                  >
                    Longitude
                  </Typography>
                  <TextField
                    id="region-longitude"
                    name="longitude"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    fullWidth
                    size="small"
                    error={lng.length > 0 && !validLng}
                    helperText={
                      lng.length > 0 && !validLng
                        ? "Must be between -180 and 180"
                        : "Decimal degrees (E/W)"
                    }
                    slotProps={{
                      htmlInput: { step: "any", "aria-label": "Longitude" },
                      input: {
                        endAdornment: (
                          <InputAdornment position="end">°E</InputAdornment>
                        ),
                      },
                    }}
                    sx={{
                      "& input": { fontFamily: "monospace", fontSize: "0.84rem" },
                    }}
                  />
                </Box>
              </Box>

              {/* Radius Slider + Number Input */}
              <Box
                sx={{
                  px: 2.25,
                  py: 1.75,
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
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  flexWrap="wrap"
                  gap={1}
                  sx={{ mb: 1 }}
                >
                  <Stack direction="row" alignItems="center" gap={0.75}>
                    <RadarRoundedIcon
                      sx={{ fontSize: 16, color: "primary.main" }}
                    />
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      Coverage Radius
                    </Typography>
                  </Stack>
                  <TextField
                    id="region-radius"
                    name="radius_km"
                    type="number"
                    size="small"
                    value={radius}
                    onChange={(e) => setRadius(e.target.value)}
                    error={!validRadius}
                    slotProps={{
                      htmlInput: { min: 1, max: 500, "aria-label": "Radius in km" },
                      input: {
                        endAdornment: (
                          <InputAdornment position="end">km</InputAdornment>
                        ),
                      },
                    }}
                    sx={{ width: 118 }}
                  />
                </Stack>
                <Box sx={{ px: 1 }}>
                  <Slider
                    value={validRadius ? radiusNum : 50}
                    min={1}
                    max={500}
                    step={1}
                    onChange={(_, v) => setRadius(String(v))}
                    marks={[
                      { value: 1, label: "1" },
                      { value: 100, label: "100" },
                      { value: 250, label: "250" },
                      { value: 500, label: "500" },
                    ]}
                    sx={{
                      color: "primary.main",
                      mb: 0.5,
                      "& .MuiSlider-markLabel": {
                        fontSize: "0.66rem",
                        color: "text.disabled",
                      },
                    }}
                  />
                </Box>
              </Box>

              {/* Optional Reported Area */}
              <Box sx={{ minWidth: 0 }}>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  flexWrap="wrap"
                  gap={1}
                  sx={{ mb: 0.75 }}
                >
                  <Typography
                    component="label"
                    htmlFor="region-area"
                    variant="caption"
                    sx={{
                      fontWeight: 700,
                      color: "text.secondary",
                      fontSize: "0.72rem",
                    }}
                  >
                    Reported area (optional)
                  </Typography>
                  <Chip
                    label={`Use calc (${Math.round(geometry.estArea).toLocaleString()} km²)`}
                    size="small"
                    clickable
                    variant="outlined"
                    color="primary"
                    onClick={() =>
                      setArea(String(Math.round(geometry.estArea)))
                    }
                    sx={{ height: 20, fontSize: "0.64rem", fontWeight: 700 }}
                  />
                </Stack>
                <TextField
                  id="region-area"
                  name="area_km2"
                  type="number"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder={`Auto: ~${Math.round(geometry.estArea).toLocaleString()}`}
                  fullWidth
                  size="small"
                  helperText="Overrides display area only; polygon geometry uses radius above"
                  slotProps={{
                    htmlInput: { "aria-label": "Reported area in km²" },
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <SquareFootRoundedIcon
                            sx={{ fontSize: 16, color: "text.secondary" }}
                          />
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">km²</InputAdornment>
                      ),
                    },
                  }}
                />
              </Box>
            </Stack>
          </Box>

          {/* Right: Live Geometry Preview */}
          <Box sx={{ minWidth: 0 }}>
            <Box
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                borderRadius: 2.5,
                border: 1,
                borderColor: (t) => alpha(t.palette.primary.main, 0.3),
                overflow: "hidden",
                bgcolor: (t) =>
                  t.palette.mode === "dark"
                    ? "rgba(6,182,212,0.04)"
                    : "rgba(6,182,212,0.03)",
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{
                  px: 2,
                  py: 1.25,
                  borderBottom: 1,
                  borderColor: "divider",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: "primary.main",
                  }}
                >
                  Polygon Preview
                </Typography>
                <Chip
                  label="64-pt Circle"
                  size="small"
                  variant="outlined"
                  color="primary"
                  sx={{ height: 19, fontSize: "0.62rem", fontWeight: 700 }}
                />
              </Stack>

              {/* Radar SVG Preview */}
              <Stack
                alignItems="center"
                justifyContent="center"
                gap={1.25}
                sx={{
                  flex: 1,
                  p: 2,
                  background: (t) =>
                    t.palette.mode === "dark"
                      ? "radial-gradient(circle at center, rgba(6,182,212,0.12) 0%, rgba(3,7,18,0.85) 75%)"
                      : "radial-gradient(circle at center, rgba(6,182,212,0.12) 0%, rgba(241,245,249,0.9) 78%)",
                }}
              >
                <svg
                  viewBox="-14 -8 228 218"
                  width="100%"
                  height="196"
                  role="img"
                  aria-label="Live circular region boundary preview"
                >
                  {/* Grid rings */}
                  {[30, 56, 82].map((ring) => (
                    <circle
                      key={ring}
                      cx="100"
                      cy="100"
                      r={ring}
                      fill="none"
                      stroke="rgba(148,163,184,0.22)"
                      strokeWidth="1"
                      strokeDasharray={ring === 82 ? "4 4" : undefined}
                    />
                  ))}
                  {/* Crosshair axes */}
                  <line
                    x1="12"
                    y1="100"
                    x2="188"
                    y2="100"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="1"
                  />
                  <line
                    x1="100"
                    y1="12"
                    x2="100"
                    y2="188"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="1"
                  />
                  {/* Cardinal letters */}
                  <text
                    x="100"
                    y="4"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10"
                    fontWeight="700"
                  >
                    N
                  </text>
                  <text
                    x="100"
                    y="204"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10"
                    fontWeight="700"
                  >
                    S
                  </text>
                  <text
                    x="2"
                    y="103"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10"
                    fontWeight="700"
                  >
                    W
                  </text>
                  <text
                    x="198"
                    y="103"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10"
                    fontWeight="700"
                  >
                    E
                  </text>
                  {/* Scaled active polygon */}
                  <circle
                    cx="100"
                    cy="100"
                    r={geometry.previewR}
                    fill="rgba(6,182,212,0.18)"
                    stroke="#06b6d4"
                    strokeWidth="2"
                  />
                  {/* Radius vector */}
                  <line
                    x1="100"
                    y1="100"
                    x2={100 + geometry.previewR}
                    y2="100"
                    stroke="#10b981"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                  {/* Center pin */}
                  <circle cx="100" cy="100" r="5" fill="#10b981" />
                  <circle cx="100" cy="100" r="2.5" fill="#ffffff" />
                </svg>

                {/* Non-overlapping name + radius badges below SVG */}
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="center"
                  gap={0.75}
                  flexWrap="wrap"
                  sx={{ width: "100%" }}
                >
                  <Chip
                    label={name.trim() || "Untitled Region"}
                    size="small"
                    sx={{
                      maxWidth: "100%",
                      fontWeight: 700,
                      fontSize: "0.7rem",
                      bgcolor: (t) =>
                        t.palette.mode === "dark"
                          ? "rgba(15,23,42,0.85)"
                          : "rgba(255,255,255,0.92)",
                    }}
                  />
                  <Chip
                    label={`r = ${geometry.r} km`}
                    size="small"
                    color="success"
                    variant="outlined"
                    sx={{
                      fontFamily: "monospace",
                      fontWeight: 700,
                      fontSize: "0.68rem",
                    }}
                  />
                </Stack>
              </Stack>

              {/* Computed Metrics */}
              <Box
                sx={{
                  p: 1.75,
                  borderTop: 1,
                  borderColor: "divider",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 1.25,
                }}
              >
                <MetricTile
                  label="Est. Area"
                  value={`${Math.round(geometry.estArea).toLocaleString()} km²`}
                />
                <MetricTile
                  label="Perimeter"
                  value={`${Math.round(geometry.perimeter).toLocaleString()} km`}
                />
                <MetricTile
                  label="Center Lat"
                  value={formatCoord(latNum, "N", "S")}
                />
                <MetricTile
                  label="Center Lng"
                  value={formatCoord(lngNum, "E", "W")}
                />
                <Box sx={{ gridColumn: "span 2" }}>
                  <Typography
                    variant="caption"
                    sx={{ color: "text.secondary", fontSize: "0.66rem" }}
                  >
                    Bounding Span:{" "}
                    <Typography
                      component="span"
                      sx={{
                        fontFamily: "monospace",
                        fontWeight: 700,
                        color: "text.primary",
                        fontSize: "0.66rem",
                      }}
                    >
                      ±{geometry.latDeg.toFixed(2)}° lat · ±
                      {geometry.lngDeg.toFixed(2)}° lng
                    </Typography>
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          py: 2,
          borderTop: 1,
          borderColor: "divider",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Stack direction="row" alignItems="center" gap={0.75}>
          {canSubmit || (!creating && name.trim() && validLat && validLng && validRadius) ? (
            <>
              <CheckCircleRoundedIcon
                sx={{ fontSize: 16, color: "success.main" }}
              />
              <Typography variant="caption" sx={{ color: "success.main", fontWeight: 700 }}>
                Ready to save region polygon
              </Typography>
            </>
          ) : (
            <>
              <ErrorOutlineRoundedIcon
                sx={{ fontSize: 16, color: "text.disabled" }}
              />
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Enter a name and valid coordinates to continue
              </Typography>
            </>
          )}
        </Stack>
        <Stack direction="row" gap={1}>
          <Button onClick={onClose} disabled={creating}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={onCreate}
            disabled={!canSubmit}
            aria-busy={creating}
            startIcon={
              creating ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <AddRoundedIcon />
              )
            }
          >
            {creating ? "Creating…" : "Create Region"}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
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
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", fontSize: "0.62rem", display: "block" }}
      >
        {label}
      </Typography>
      <Typography
        variant="caption"
        sx={{
          fontFamily: "monospace",
          fontWeight: 700,
          color: "text.primary",
          fontSize: "0.74rem",
        }}
        noWrap
      >
        {value}
      </Typography>
    </Box>
  );
}
