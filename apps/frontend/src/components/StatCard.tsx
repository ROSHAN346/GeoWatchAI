"use client";

import { Box, Card, Stack, Typography, Chip } from "@mui/material";
import {
  TrendingUpRounded as TrendingUpRoundedIcon,
  TrendingDownRounded as TrendingDownRoundedIcon,
} from "@mui/icons-material";

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon: React.ComponentType<any>;
  accent?: "primary" | "secondary" | "warning" | "info" | "error";
  className?: string;
}

export function StatCard({
  title,
  value,
  change,
  changeType = "neutral",
  icon: Icon,
  accent = "primary",
}: StatCardProps) {
  return (
    <Card
      elevation={0}
      sx={{
        position: "relative",
        p: 1.5,
        border: 1,
        borderColor: "divider",
        background: (t) =>
          t.palette.mode === "dark"
            ? "linear-gradient(135deg, rgba(6,182,212,0.05) 0%, rgba(16,185,129,0.03) 100%)"
            : "linear-gradient(135deg, rgba(6,182,212,0.04) 0%, rgba(16,185,129,0.02) 100%)",
        overflow: "hidden",
        "&::before": {
          content: '""',
          position: "absolute",
          inset: 0,
          padding: "1px",
          borderRadius: "12px",
          background:
            "linear-gradient(135deg, rgba(6,182,212,0.35) 0%, rgba(139,92,246,0.18) 50%, transparent 100%)",
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
          pointerEvents: "none",
        },
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1.25}>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="caption"
            sx={{
              color: "text.secondary",
              fontWeight: 700,
              fontSize: "0.66rem",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            {title}
          </Typography>
          <Typography
            variant="h5"
            sx={{
              mt: 0.25,
              fontWeight: 800,
              color: "text.primary",
              fontFeatureSettings: '"tnum"',
              letterSpacing: "-0.02em",
              lineHeight: 1.1,
            }}
          >
            {value}
          </Typography>
          {change && (
            <Chip
              size="small"
              icon={
                changeType === "positive" ? (
                  <TrendingUpRoundedIcon sx={{ fontSize: 12 }} />
                ) : changeType === "negative" ? (
                  <TrendingDownRoundedIcon sx={{ fontSize: 12 }} />
                ) : undefined
              }
              label={change}
              color={
                changeType === "positive"
                  ? "success"
                  : changeType === "negative"
                  ? "error"
                  : "default"
              }
              variant="outlined"
              sx={{ mt: 0.65, fontWeight: 700, height: 19, fontSize: "0.62rem" }}
            />
          )}
        </Box>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1.75,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            "& svg": { fontSize: 20, color: (t) => `${t.palette[accent].main} !important` },
            background: (t) => {
              const c = t.palette[accent].main;
              return `linear-gradient(135deg, ${c}1F 0%, ${c}0A 100%)`;
            },
          }}
        >
          <Icon />
        </Box>
      </Stack>
    </Card>
  );
}
