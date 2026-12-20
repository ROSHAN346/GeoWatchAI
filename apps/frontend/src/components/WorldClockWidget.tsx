"use client";

import { useEffect, useState } from "react";
import {
  Box,
  Stack,
  Typography,
  Divider,
  Chip,
} from "@mui/material";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import { FloatingWidget } from "./FloatingWidget";

const timezones = [
  { city: "New Delhi", tz: "Asia/Kolkata", flag: "IN" },
  { city: "London", tz: "Europe/London", flag: "GB" },
  { city: "Tokyo", tz: "Asia/Tokyo", flag: "JP" },
  { city: "Washington", tz: "America/New_York", flag: "US" },
];

function WorldClockItem({
  city,
  tz,
  flag,
}: {
  city: string;
  tz: string;
  flag: string;
}) {
  const [time, setTime] = useState("");

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString("en-US", {
          timeZone: tz,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [tz]);

  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} py={0.55}>
      <Stack direction="row" alignItems="center" gap={0.85} sx={{ minWidth: 0 }}>
        <Box
          sx={{
            width: 22,
            height: 22,
            borderRadius: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "0.58rem",
            fontWeight: 800,
            color: "primary.main",
            bgcolor: (t) =>
              t.palette.mode === "dark"
                ? "rgba(6,182,212,0.16)"
                : "rgba(6,182,212,0.12)",
            letterSpacing: "0.04em",
            flexShrink: 0,
          }}
        >
          {flag}
        </Box>
        <Typography
          variant="caption"
          sx={{ color: "text.secondary", fontSize: "0.68rem", fontWeight: 500 }}
          noWrap
        >
          {city}
        </Typography>
      </Stack>
      <Typography
        variant="caption"
        sx={{
          fontFamily: '"JetBrains Mono", "Menlo", monospace',
          fontWeight: 700,
          fontSize: "0.7rem",
          color: "text.primary",
          fontFeatureSettings: '"tnum"',
          flexShrink: 0,
        }}
      >
        {time}
      </Typography>
    </Stack>
  );
}

export function WorldClockWidget({ embedded = false }: { embedded?: boolean }) {
  return (
    <FloatingWidget
      title="World Clock"
      icon={<AccessTimeRoundedIcon sx={{ fontSize: 15 }} />}
      position={embedded ? "inline" : "tr"}
      defaultMinimized
    >
      <Stack divider={<Divider flexItem />}>
        {timezones.map((tz) => (
          <WorldClockItem key={tz.tz} {...tz} />
        ))}
      </Stack>
      <Stack direction="row" justifyContent="center" sx={{ mt: 0.75 }}>
        <Chip
          label="Live · UTC"
          size="small"
          variant="outlined"
          sx={{ height: 18, fontSize: "0.6rem", fontWeight: 700 }}
        />
      </Stack>
    </FloatingWidget>
  );
}
