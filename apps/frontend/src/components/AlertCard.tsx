"use client";

import {
  Card,
  CardContent,
  Stack,
  Box,
  Typography,
  Chip,
  Button,
} from "@mui/material";
import InfoRoundedIcon from "@mui/icons-material/InfoRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import ReportRoundedIcon from "@mui/icons-material/ReportRounded";
import ErrorRoundedIcon from "@mui/icons-material/ErrorRounded";

type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

interface AlertCardProps {
  severity: Severity;
  title: string;
  message: string;
  timestamp: string;
  read?: boolean;
  onMarkRead?: () => void;
  className?: string;
}

const TONES: Record<Severity, { color: "info" | "warning" | "error"; icon: typeof InfoRoundedIcon }> = {
  LOW: { color: "info", icon: InfoRoundedIcon },
  MEDIUM: { color: "warning", icon: WarningAmberRoundedIcon },
  HIGH: { color: "warning", icon: ReportRoundedIcon },
  CRITICAL: { color: "error", icon: ErrorRoundedIcon },
};

export function AlertCard({
  severity,
  title,
  message,
  timestamp,
  read = false,
  onMarkRead,
}: AlertCardProps) {
  const tone = TONES[severity];
  const Icon = tone.icon;

  return (
    <Card
      elevation={0}
      sx={{
        position: "relative",
        overflow: "hidden",
        opacity: read ? 0.6 : 1,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        transition: "all 200ms",
        "&:hover": {
          borderColor: read ? "divider" : `${tone.color}.main`,
          transform: "translateY(-1px)",
          boxShadow: 3,
        },
        ...(read === false && {
          borderLeft: 3,
          borderLeftColor: `${tone.color}.main`,
        }),
      }}
    >
      <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
        <Stack direction="row" alignItems="flex-start" gap={1.5}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              color: `${tone.color}.main`,
              bgcolor: (t) => `${t.palette[tone.color].main}1F`,
            }}
          >
            <Icon fontSize="small" />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack
              direction="row"
              alignItems="center"
              gap={1}
              flexWrap="wrap"
              sx={{ mb: 0.75 }}
            >
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 700, color: "text.primary" }}
                noWrap
              >
                {title}
              </Typography>
              <Chip
                label={severity}
                size="small"
                color={tone.color}
                variant="filled"
                sx={{ height: 22, fontWeight: 700, letterSpacing: "0.04em" }}
              />
            </Stack>
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {message}
            </Typography>
            <Stack direction="row" alignItems="center" gap={2} sx={{ mt: 1.25 }}>
              <Typography
                variant="caption"
                sx={{ color: "text.disabled", fontWeight: 500 }}
              >
                {timestamp}
              </Typography>
              {!read && onMarkRead && (
                <Button
                  onClick={onMarkRead}
                  size="small"
                  variant="text"
                  sx={{
                    color: "primary.main",
                    textTransform: "none",
                    fontWeight: 700,
                    p: 0,
                    minWidth: 0,
                    "&:hover": { color: "primary.light", bgcolor: "transparent" },
                  }}
                >
                  Mark as read
                </Button>
              )}
            </Stack>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
