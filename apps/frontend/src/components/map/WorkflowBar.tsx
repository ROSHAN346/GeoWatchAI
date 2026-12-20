"use client";

import {
  Box,
  Card,
  Chip,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import SatelliteAltRoundedIcon from "@mui/icons-material/SatelliteAltRounded";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";

export interface WorkflowBarProps {
  regionCount: number;
  satelliteCount: number;
  computedCount: number;
  onAddRegion: () => void;
  onFetchSatellite: () => void;
  onDetectChanges: () => void;
}

interface StepConfig {
  step: number;
  title: string;
  statusText: string;
  done: boolean;
  icon: React.ReactNode;
  accent: string;
  accentSecondary: string;
  onClick: () => void;
}

export function WorkflowBar({
  regionCount,
  satelliteCount,
  computedCount,
  onAddRegion,
  onFetchSatellite,
  onDetectChanges,
}: WorkflowBarProps) {
  const hasRegion = regionCount > 0;
  const hasScenes = satelliteCount > 0;
  const canDetect = computedCount >= 2;

  const completedSteps =
    (hasRegion ? 1 : 0) + (hasScenes ? 1 : 0) + (canDetect ? 1 : 0);
  const progressPct = Math.round((completedSteps / 3) * 100);

  const steps: StepConfig[] = [
    {
      step: 1,
      title: "Add Region",
      statusText: hasRegion ? `${regionCount} saved` : "Start",
      done: hasRegion,
      icon: <AddRoundedIcon sx={{ fontSize: 15 }} />,
      accent: "#06b6d4",
      accentSecondary: "#10b981",
      onClick: onAddRegion,
    },
    {
      step: 2,
      title: "Fetch Data",
      statusText: hasScenes ? `${satelliteCount} scenes` : hasRegion ? "Next" : "Step 2",
      done: hasScenes,
      icon: <SatelliteAltRoundedIcon sx={{ fontSize: 14 }} />,
      accent: "#10b981",
      accentSecondary: "#06b6d4",
      onClick: onFetchSatellite,
    },
    {
      step: 3,
      title: "Detect Changes",
      statusText: canDetect ? `${computedCount} ready` : `${computedCount}/2 cached`,
      done: canDetect,
      icon: <CompareArrowsRoundedIcon sx={{ fontSize: 15 }} />,
      accent: "#f59e0b",
      accentSecondary: "#ef4444",
      onClick: onDetectChanges,
    },
  ];

  return (
    <Card
      elevation={6}
      sx={{
        position: "absolute",
        bottom: { xs: 76, md: 50 },
        left: { xs: 10, md: 16 },
        zIndex: 1100,
        border: 1,
        borderColor: "divider",
        borderRadius: 2.5,
        backdropFilter: "blur(16px)",
        width: { xs: "calc(100% - 20px)", md: "calc(100% - 32px)" },
        maxWidth: { xs: "calc(100% - 20px)", md: 510 },
        overflow: "hidden",
        bgcolor: (t) =>
          t.palette.mode === "dark"
            ? "rgba(11, 17, 32, 0.88)"
            : "rgba(255, 255, 255, 0.94)",
        boxShadow: (t) =>
          t.palette.mode === "dark"
            ? "0 12px 32px rgba(0,0,0,0.48), 0 0 0 1px rgba(6,182,212,0.08)"
            : "0 10px 28px rgba(15,23,42,0.14)",
      }}
    >
      {/* Progress rail */}
      <LinearProgress
        variant="determinate"
        value={progressPct}
        sx={{
          height: 2.5,
          bgcolor: (t) =>
            t.palette.mode === "dark"
              ? "rgba(255,255,255,0.06)"
              : "rgba(15,23,42,0.06)",
          "& .MuiLinearProgress-bar": {
            background:
              "linear-gradient(90deg, #06b6d4 0%, #10b981 50%, #f59e0b 100%)",
          },
        }}
      />

      {/* Slim Header */}
      <Stack
        direction="row"
        alignItems="center"
        gap={0.75}
        sx={{
          px: 1.25,
          py: 0.6,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Box
          sx={{
            width: 20,
            height: 20,
            borderRadius: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background:
              "linear-gradient(135deg, rgba(6,182,212,0.24) 0%, rgba(16,185,129,0.2) 100%)",
            color: "primary.main",
            flexShrink: 0,
          }}
        >
          <BoltRoundedIcon sx={{ fontSize: 13 }} />
        </Box>
        <Typography
          variant="caption"
          sx={{ fontWeight: 800, color: "text.primary", fontSize: "0.72rem" }}
          noWrap
        >
          Analysis Workflow
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Chip
          label={`${completedSteps}/3 ready`}
          size="small"
          color={completedSteps === 3 ? "success" : "primary"}
          variant={completedSteps === 3 ? "filled" : "outlined"}
          sx={{ height: 18, fontWeight: 700, fontSize: "0.6rem" }}
        />
      </Stack>

      {/* Always-visible single row of 3 compact workflow steps */}
      <Stack
        direction="row"
        alignItems="stretch"
        gap={0.5}
        sx={{ p: 0.85 }}
      >
        {steps.map((s, idx) => {
          const isNextAction =
            (idx === 0 && !hasRegion) ||
            (idx === 1 && hasRegion && !hasScenes) ||
            (idx === 2 && hasScenes && !canDetect);

          return (
            <Stack
              key={s.step}
              direction="row"
              alignItems="center"
              gap={0.35}
              sx={{ flex: 1, minWidth: 0 }}
            >
              <Box
                role="button"
                tabIndex={0}
                aria-label={`Step ${s.step}: ${s.title}`}
                onClick={s.onClick}
                onKeyDown={(e: React.KeyboardEvent) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    s.onClick();
                  }
                }}
                sx={{
                  width: "100%",
                  minWidth: 0,
                  cursor: "pointer",
                  borderRadius: 1.5,
                  px: { xs: 0.65, sm: 0.9 },
                  py: 0.65,
                  border: 1,
                  borderColor: isNextAction
                    ? s.accent
                    : s.done
                    ? alpha(s.accent, 0.35)
                    : "divider",
                  bgcolor: (t) =>
                    isNextAction
                      ? alpha(s.accent, t.palette.mode === "dark" ? 0.14 : 0.08)
                      : t.palette.mode === "dark"
                      ? "rgba(255,255,255,0.03)"
                      : "rgba(248,250,252,0.8)",
                  transition: "all 150ms ease",
                  display: "flex",
                  alignItems: "center",
                  gap: { xs: 0.6, sm: 0.75 },
                  "&:focus-visible": {
                    outline: "2px solid",
                    outlineColor: s.accent,
                    outlineOffset: 1,
                  },
                  "&:hover": {
                    borderColor: s.accent,
                    bgcolor: alpha(s.accent, 0.12),
                  },
                }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 24,
                    height: 24,
                    borderRadius: 1.15,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "common.white",
                    background: `linear-gradient(135deg, ${s.accent} 0%, ${s.accentSecondary} 100%)`,
                    flexShrink: 0,
                  }}
                >
                  {s.icon}
                </Box>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" alignItems="center" gap={0.35}>
                    <Typography
                      variant="caption"
                      sx={{
                        fontWeight: 800,
                        color: "text.primary",
                        fontSize: { xs: "0.64rem", sm: "0.7rem" },
                        lineHeight: 1.15,
                      }}
                      noWrap
                    >
                      {s.title}
                    </Typography>
                    {s.done && (
                      <CheckCircleRoundedIcon
                        sx={{ fontSize: 12, color: s.accent, flexShrink: 0 }}
                      />
                    )}
                  </Stack>
                  <Typography
                    variant="caption"
                    sx={{
                      color: s.done || isNextAction ? s.accent : "text.secondary",
                      fontWeight: 700,
                      fontSize: "0.58rem",
                      lineHeight: 1.15,
                      display: "block",
                    }}
                    noWrap
                  >
                    {s.statusText}
                  </Typography>
                </Box>
              </Box>

              {idx < steps.length - 1 && (
                <ChevronRightRoundedIcon
                  aria-hidden="true"
                  sx={{
                    display: { xs: "none", sm: "block" },
                    fontSize: 14,
                    color: "text.disabled",
                    flexShrink: 0,
                  }}
                />
              )}
            </Stack>
          );
        })}
      </Stack>
    </Card>
  );
}
