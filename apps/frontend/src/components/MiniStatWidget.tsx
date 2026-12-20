"use client";

import { Box, Stack, Typography, Divider } from "@mui/material";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import TrendingDownRoundedIcon from "@mui/icons-material/TrendingDownRounded";
import HorizontalRuleRoundedIcon from "@mui/icons-material/HorizontalRuleRounded";

type ToneKey = "cyan" | "emerald" | "violet" | "amber" | "rose";

interface MiniStatProps {
  label: string;
  value: string | number;
  change?: number;
  suffix?: string;
  color?: ToneKey;
}

const TONE_TO_PALETTE: Record<ToneKey, "primary" | "secondary" | "info" | "warning" | "error"> = {
  cyan: "primary",
  emerald: "secondary",
  violet: "info",
  amber: "warning",
  rose: "error",
};

function MiniStat({ label, value, change, suffix = "", color = "cyan" }: MiniStatProps) {
  const paletteColor = TONE_TO_PALETTE[color];
  const Icon =
    change === undefined
      ? HorizontalRuleRoundedIcon
      : change > 0
      ? TrendingUpRoundedIcon
      : TrendingDownRoundedIcon;

  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" py={1.25}>
      <Stack direction="row" alignItems="center" gap={1.5}>
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: 1.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: (t) => `${t.palette[paletteColor].main}1F`,
          }}
        >
          <Icon sx={{ color: `${paletteColor}.main`, fontSize: 18 }} />
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {label}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, color: "text.primary" }}>
            {value}
            {suffix}
          </Typography>
        </Box>
      </Stack>
      {change !== undefined && (
        <Typography
          variant="caption"
          sx={{
            fontWeight: 700,
            color: change >= 0 ? "success.main" : "error.main",
          }}
        >
          {change >= 0 ? "+" : ""}
          {change}%
        </Typography>
      )}
    </Stack>
  );
}

export function MiniStatsWidget() {
  return (
    <Box>
      <Stack divider={<Divider flexItem />} sx={{ gap: 0 }}>
        <MiniStat label="Vegetation Health" value="87.3" change={2.4} suffix="%" color="emerald" />
        <MiniStat label="Water Coverage" value="12.1" change={-0.8} suffix="%" color="cyan" />
        <MiniStat label="Urban Expansion" value="3.2" change={1.1} suffix="%" color="violet" />
        <MiniStat label="Active Alerts" value="4" change={-12} suffix="" color="rose" />
      </Stack>
    </Box>
  );
}
