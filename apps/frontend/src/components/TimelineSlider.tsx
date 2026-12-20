"use client";

import {
  Card,
  CardContent,
  Stack,
  Box,
  Typography,
  Slider,
} from "@mui/material";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";

interface TimelineSliderProps {
  startDate: string;
  endDate: string;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  className?: string;
}

export function TimelineSlider({
  startDate,
  endDate,
  value,
  onChange,
}: TimelineSliderProps) {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();

  const fmt = (ts: number) =>
    new Date(ts).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });

  const fmtIsoDate = (ts: number) => {
    const d = new Date(ts);
    return Number.isFinite(d.getTime()) ? d.toISOString().split("T")[0] : "";
  };

  return (
    <Card
      elevation={0}
      sx={{
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 2 }}
        >
          <Stack direction="row" alignItems="center" gap={1}>
            <CalendarMonthRoundedIcon
              sx={{ color: "text.secondary", fontSize: 18 }}
            />
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Timeline
            </Typography>
          </Stack>
          <Stack direction="row" alignItems="center" gap={0.75}>
            <Typography variant="body2" sx={{ fontWeight: 700, color: "text.primary" }}>
              {fmt(value[0])}
            </Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              to
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700, color: "text.primary" }}>
              {fmt(value[1])}
            </Typography>
          </Stack>
        </Stack>

        <Box sx={{ px: 1 }}>
          <Slider
            value={value}
            min={start}
            max={end}
            onChange={(_, v) => onChange(v as [number, number])}
            valueLabelDisplay="auto"
            valueLabelFormat={fmtIsoDate}
            disableSwap
            sx={{
              color: "primary.main",
              "& .MuiSlider-rail": { opacity: 0.18 },
              "& .MuiSlider-thumb": {
                "&:hover, &.Mui-focusVisible": {
                  boxShadow: "0 0 0 8px rgba(6,182,212,0.16)",
                },
              },
            }}
          />
        </Box>

        <Stack direction="row" justifyContent="space-between" sx={{ mt: 1 }}>
          <Typography variant="caption" sx={{ color: "text.disabled" }}>
            {startDate}
          </Typography>
          <Typography variant="caption" sx={{ color: "text.disabled" }}>
            {endDate}
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}
