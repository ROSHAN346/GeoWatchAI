"use client";

import { useMemo } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import CloudRoundedIcon from "@mui/icons-material/CloudRounded";
import CalendarTodayRoundedIcon from "@mui/icons-material/CalendarTodayRounded";
import Inventory2RoundedIcon from "@mui/icons-material/Inventory2Rounded";
import CloudOffRoundedIcon from "@mui/icons-material/CloudOffRounded";
import GrassRoundedIcon from "@mui/icons-material/GrassRounded";
import WaterDropRoundedIcon from "@mui/icons-material/WaterDropRounded";
import LocationCityRoundedIcon from "@mui/icons-material/LocationCityRounded";
import ThermostatRoundedIcon from "@mui/icons-material/ThermostatRounded";
import type { ImageProcessState } from "@/lib/api";

export interface DetectChangesDialogProps {
  open: boolean;
  onClose: () => void;
  regions: any[];
  selectedRegionId: string;
  setSelectedRegionId: (v: string) => void;
  satelliteImages: any[];
  imageStates: Record<string, ImageProcessState>;
  imageA: string;
  setImageA: (v: string) => void;
  imageB: string;
  setImageB: (v: string) => void;
  detecting: boolean;
  onDetect: () => void;
}

export function DetectChangesDialog({
  open,
  onClose,
  regions,
  selectedRegionId,
  setSelectedRegionId,
  satelliteImages,
  imageStates,
  imageA,
  setImageA,
  imageB,
  setImageB,
  detecting,
  onDetect,
}: DetectChangesDialogProps) {
  const sceneOptions = useMemo(() => {
    const filtered = selectedRegionId
      ? satelliteImages.filter(
          (img) => String(img.region_id) === String(selectedRegionId)
        )
      : satelliteImages;
    const list = filtered.length > 0 ? filtered : satelliteImages;
    return [...list].sort((a, b) => {
      const ta = new Date(a.date || 0).getTime();
      const tb = new Date(b.date || 0).getTime();
      return ta - tb;
    });
  }, [satelliteImages, selectedRegionId]);

  const imgObjA = useMemo(
    () => sceneOptions.find((img) => img.image_id === imageA) ?? null,
    [sceneOptions, imageA]
  );
  const imgObjB = useMemo(
    () => sceneOptions.find((img) => img.image_id === imageB) ?? null,
    [sceneOptions, imageB]
  );

  const stateA = imgObjA ? imageStates[imgObjA.image_id] : undefined;
  const stateB = imgObjB ? imageStates[imgObjB.image_id] : undefined;

  const dayDiff = useMemo(() => {
    if (!imgObjA?.date || !imgObjB?.date) return null;
    const ta = new Date(imgObjA.date).getTime();
    const tb = new Date(imgObjB.date).getTime();
    if (!Number.isFinite(ta) || !Number.isFinite(tb)) return null;
    return Math.round((tb - ta) / 86_400_000);
  }, [imgObjA, imgObjB]);

  const isDuplicate = Boolean(imageA && imageB && imageA === imageB);
  const isReversed = dayDiff !== null && dayDiff < 0;
  const missingCache =
    (imgObjA && !stateA?.computed) || (imgObjB && !stateB?.computed);

  const canSubmit =
    Boolean(selectedRegionId) &&
    Boolean(imageA) &&
    Boolean(imageB) &&
    !isDuplicate &&
    !detecting;

  const handleAutoSelect = () => {
    if (sceneOptions.length < 2) return;
    const computed = sceneOptions.filter(
      (img) => imageStates[img.image_id]?.computed
    );
    const pool = computed.length >= 2 ? computed : sceneOptions;
    setImageA(pool[0].image_id);
    setImageB(pool[pool.length - 1].image_id);
  };

  const handleSwap = () => {
    const prevA = imageA;
    setImageA(imageB);
    setImageB(prevA);
  };

  return (
    <Dialog
      open={open}
      onClose={detecting ? undefined : onClose}
      aria-labelledby="detect-changes-title"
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
            "linear-gradient(90deg, #f59e0b 0%, #f97316 50%, #ef4444 100%)",
        }}
      />
      {detecting && <LinearProgress color="warning" sx={{ height: 3 }} />}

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
              ? "linear-gradient(135deg, rgba(245,158,11,0.12) 0%, rgba(239,68,68,0.04) 100%)"
              : "linear-gradient(135deg, rgba(245,158,11,0.09) 0%, rgba(239,68,68,0.04) 100%)",
        }}
      >
        <Avatar
          aria-hidden="true"
          sx={{
            background: "linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)",
            color: "common.white",
            width: 46,
            height: 46,
            boxShadow: "0 6px 18px rgba(245,158,11,0.35)",
          }}
        >
          <CompareArrowsRoundedIcon />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Typography
              id="detect-changes-title"
              component="h2"
              variant="h6"
              sx={{ fontWeight: 800, lineHeight: 1.2 }}
            >
              Detect Environmental Changes
            </Typography>
            <Chip
              label="Step 3 of 3"
              size="small"
              color="warning"
              variant="outlined"
              sx={{ height: 20, fontSize: "0.66rem", fontWeight: 700 }}
            />
          </Stack>
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", display: "block", mt: 0.35 }}
          >
            Compare two processed Sentinel-2 scenes to quantify vegetation, water, and urban shifts
          </Typography>
        </Box>
        <IconButton
          aria-label="Close detect changes dialog"
          onClick={onClose}
          disabled={detecting}
          size="small"
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: 3 }}>
        <Stack gap={2.5}>
          {/* Region + quick helpers */}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            alignItems={{ sm: "center" }}
            gap={1.5}
          >
            <FormControl fullWidth required size="small">
              <InputLabel id="detect-region-label">Region</InputLabel>
              <Select
                labelId="detect-region-label"
                id="detect-region"
                value={selectedRegionId}
                label="Region"
                onChange={(e) => setSelectedRegionId(String(e.target.value))}
              >
                <MenuItem value="" disabled>
                  Select a region
                </MenuItem>
                {regions.map((r) => (
                  <MenuItem key={r.id} value={String(r.id)}>
                    {r.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button
              variant="outlined"
              color="warning"
              size="small"
              startIcon={<AutoAwesomeRoundedIcon sx={{ fontSize: 16 }} />}
              disabled={sceneOptions.length < 2}
              onClick={handleAutoSelect}
              sx={{ flexShrink: 0, whiteSpace: "nowrap", height: 40, px: 2 }}
            >
              Auto-pick pair
            </Button>
          </Stack>

          {/* Side-by-side Scene Comparison */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr auto 1fr" },
              gap: 1.5,
              alignItems: "stretch",
            }}
          >
            <SceneSelectorCard
              slotLabel="Scene A · Before"
              accent="#06b6d4"
              id="detect-image-a"
              value={imageA}
              onChange={setImageA}
              scenes={sceneOptions}
              imageStates={imageStates}
              selectedImg={imgObjA}
              selectedState={stateA}
              emptyText="Choose earlier scene"
            />

            {/* Center swap + delta pill */}
            <Stack
              alignItems="center"
              justifyContent="center"
              gap={1}
              sx={{ py: { xs: 0.5, md: 0 } }}
            >
              <Tooltip title="Swap Scene A and Scene B">
                <span>
                  <IconButton
                    onClick={handleSwap}
                    disabled={!imageA && !imageB}
                    aria-label="Swap before and after scenes"
                    sx={{
                      border: 1,
                      borderColor: "divider",
                      bgcolor: "background.paper",
                      "&:hover": {
                        borderColor: "warning.main",
                        color: "warning.main",
                      },
                    }}
                  >
                    <SwapHorizRoundedIcon />
                  </IconButton>
                </span>
              </Tooltip>
              {dayDiff !== null && !isDuplicate && (
                <Chip
                  label={
                    dayDiff === 0
                      ? "Same day"
                      : `${Math.abs(dayDiff)}d ${dayDiff > 0 ? "→" : "←"}`
                  }
                  size="small"
                  color={isReversed ? "warning" : "primary"}
                  variant="outlined"
                  sx={{
                    height: 20,
                    fontSize: "0.64rem",
                    fontWeight: 800,
                    fontFamily: "monospace",
                  }}
                />
              )}
            </Stack>

            <SceneSelectorCard
              slotLabel="Scene B · After"
              accent="#f59e0b"
              id="detect-image-b"
              value={imageB}
              onChange={setImageB}
              scenes={sceneOptions}
              imageStates={imageStates}
              selectedImg={imgObjB}
              selectedState={stateB}
              emptyText="Choose later scene"
            />
          </Box>

          {/* Contextual Alerts */}
          {sceneOptions.length === 0 && (
            <Alert severity="info" variant="outlined" sx={{ borderRadius: 2 }}>
              No satellite scenes loaded yet. Use <strong>Fetch Satellite</strong> to search Copernicus imagery first.
            </Alert>
          )}
          {isDuplicate && (
            <Alert severity="error" variant="outlined" sx={{ borderRadius: 2 }}>
              Scene A and Scene B are identical. Select two different acquisition dates to compute change.
            </Alert>
          )}
          {isReversed && !isDuplicate && (
            <Alert
              severity="warning"
              variant="outlined"
              sx={{ borderRadius: 2 }}
              action={
                <Button color="warning" size="small" onClick={handleSwap}>
                  Swap
                </Button>
              }
            >
              Scene B is earlier than Scene A. Swap them for chronological change detection.
            </Alert>
          )}
          {!isDuplicate && missingCache && (
            <Alert severity="warning" variant="outlined" sx={{ borderRadius: 2 }}>
              Both scenes must be processed (NDVI / NDWI / NDBI cached in PostgreSQL) before running change detection.
            </Alert>
          )}

          {/* Analysis Scope Strip */}
          <Box
            sx={{
              p: 1.75,
              borderRadius: 2,
              border: 1,
              borderColor: "divider",
              bgcolor: (t) =>
                t.palette.mode === "dark"
                  ? "rgba(255,255,255,0.02)"
                  : "rgba(15,23,42,0.02)",
            }}
          >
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
              Metrics Computed
            </Typography>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip
                icon={<GrassRoundedIcon sx={{ fontSize: 14 }} />}
                label="Vegetation (NDVI)"
                size="small"
                color="success"
                variant="outlined"
                sx={{ fontWeight: 600, fontSize: "0.7rem" }}
              />
              <Chip
                icon={<WaterDropRoundedIcon sx={{ fontSize: 14 }} />}
                label="Water (NDWI)"
                size="small"
                color="primary"
                variant="outlined"
                sx={{ fontWeight: 600, fontSize: "0.7rem" }}
              />
              <Chip
                icon={<LocationCityRoundedIcon sx={{ fontSize: 14 }} />}
                label="Urban (NDBI)"
                size="small"
                color="info"
                variant="outlined"
                sx={{ fontWeight: 600, fontSize: "0.7rem" }}
              />
              <Chip
                icon={<ThermostatRoundedIcon sx={{ fontSize: 14 }} />}
                label="Weather Context"
                size="small"
                variant="outlined"
                sx={{ fontWeight: 600, fontSize: "0.7rem" }}
              />
            </Stack>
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
          {detecting
            ? "Comparing spectral indices and scoring severity…"
            : dayDiff !== null && !isDuplicate
            ? `Comparing ${Math.abs(dayDiff)}-day interval`
            : "Select a region and two scenes to compare"}
        </Typography>
        <Stack direction="row" gap={1}>
          <Button onClick={onClose} disabled={detecting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            onClick={onDetect}
            disabled={!canSubmit}
            aria-busy={detecting}
            startIcon={
              detecting ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <CompareArrowsRoundedIcon />
              )
            }
          >
            {detecting ? "Detecting…" : "Run Change Detection"}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

function SceneSelectorCard({
  slotLabel,
  accent,
  id,
  value,
  onChange,
  scenes,
  imageStates,
  selectedImg,
  selectedState,
  emptyText,
}: {
  slotLabel: string;
  accent: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  scenes: any[];
  imageStates: Record<string, ImageProcessState>;
  selectedImg: any;
  selectedState?: ImageProcessState;
  emptyText: string;
}) {
  const isComputed = Boolean(selectedState?.computed);
  const isDownloaded = Boolean(selectedState?.downloaded || isComputed);

  return (
    <Box
      sx={{
        p: 1.75,
        borderRadius: 2.5,
        border: 1,
        borderColor: value ? alpha(accent, 0.5) : "divider",
        bgcolor: (t) =>
          value
            ? alpha(accent, t.palette.mode === "dark" ? 0.08 : 0.04)
            : t.palette.mode === "dark"
            ? "rgba(255,255,255,0.02)"
            : "rgba(15,23,42,0.02)",
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        minWidth: 0,
      }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography
          variant="caption"
          sx={{
            fontWeight: 800,
            color: accent,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
          }}
        >
          {slotLabel}
        </Typography>
        {selectedImg && (
          <Chip
            icon={
              isComputed ? (
                <BoltRoundedIcon sx={{ fontSize: 12 }} />
              ) : isDownloaded ? (
                <Inventory2RoundedIcon sx={{ fontSize: 12 }} />
              ) : (
                <CloudOffRoundedIcon sx={{ fontSize: 12 }} />
              )
            }
            label={
              isComputed
                ? "Ready"
                : isDownloaded
                ? "Needs Process"
                : "Not Downloaded"
            }
            size="small"
            color={isComputed ? "success" : isDownloaded ? "warning" : "default"}
            variant={isComputed ? "filled" : "outlined"}
            sx={{ height: 19, fontSize: "0.62rem", fontWeight: 700 }}
          />
        )}
      </Stack>

      <FormControl fullWidth size="small">
        <InputLabel id={`${id}-label`}>{emptyText}</InputLabel>
        <Select
          labelId={`${id}-label`}
          id={id}
          value={value}
          label={emptyText}
          onChange={(e) => onChange(String(e.target.value))}
          renderValue={(v) => {
            if (!v) return emptyText;
            const match = scenes.find((s) => s.image_id === v);
            return match ? `${match.date} · ${match.image_id}` : String(v);
          }}
        >
          <MenuItem value="" disabled>
            {emptyText}
          </MenuItem>
          {scenes.map((img) => {
            const st = imageStates[img.image_id];
            return (
              <MenuItem key={img.image_id} value={img.image_id}>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  gap={1}
                  sx={{ width: "100%" }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      variant="caption"
                      sx={{
                        fontFamily: "monospace",
                        fontWeight: 700,
                        display: "block",
                      }}
                      noWrap
                    >
                      {img.image_id}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {img.date} · {img.cloud_cover}% cloud
                    </Typography>
                  </Box>
                  <Chip
                    label={
                      st?.computed
                        ? "Cached"
                        : st?.downloaded
                        ? "Downloaded"
                        : "Remote"
                    }
                    size="small"
                    color={
                      st?.computed
                        ? "success"
                        : st?.downloaded
                        ? "warning"
                        : "default"
                    }
                    variant="outlined"
                    sx={{ height: 18, fontSize: "0.6rem", fontWeight: 700 }}
                  />
                </Stack>
              </MenuItem>
            );
          })}
        </Select>
      </FormControl>

      {selectedImg ? (
        <Stack gap={0.75}>
          <Stack direction="row" alignItems="center" gap={0.75}>
            <CalendarTodayRoundedIcon
              sx={{ fontSize: 13, color: "text.secondary" }}
            />
            <Typography
              variant="caption"
              sx={{ fontWeight: 700, color: "text.primary" }}
            >
              {selectedImg.date}
            </Typography>
            <Box sx={{ flex: 1 }} />
            <CloudRoundedIcon sx={{ fontSize: 13, color: "text.secondary" }} />
            <Typography
              variant="caption"
              sx={{ fontFamily: "monospace", color: "text.secondary" }}
            >
              {selectedImg.cloud_cover}% cloud
            </Typography>
          </Stack>
          <Typography
            variant="caption"
            sx={{
              fontFamily: "monospace",
              fontSize: "0.66rem",
              color: "text.secondary",
            }}
            noWrap
            title={selectedImg.image_id}
          >
            ID: {selectedImg.image_id}
          </Typography>
        </Stack>
      ) : (
        <Box
          sx={{
            py: 1,
            borderRadius: 1.5,
            border: 1,
            borderStyle: "dashed",
            borderColor: "divider",
            textAlign: "center",
          }}
        >
          <Typography variant="caption" sx={{ color: "text.disabled" }}>
            No scene selected
          </Typography>
        </Box>
      )}
    </Box>
  );
}
