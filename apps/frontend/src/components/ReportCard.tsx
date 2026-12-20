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
import ArticleRoundedIcon from "@mui/icons-material/ArticleRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";

interface ReportCardProps {
  title: string;
  summary: string;
  riskLevel: string;
  generatedAt: string;
  onView?: () => void;
  onDownload?: () => void;
  className?: string;
}

const riskColors: Record<string, "success" | "warning" | "error" | "default"> = {
  LOW: "success",
  MEDIUM: "warning",
  HIGH: "warning",
  CRITICAL: "error",
};

export function ReportCard({
  title,
  summary,
  riskLevel,
  generatedAt,
  onView,
  onDownload,
}: ReportCardProps) {
  return (
    <Card
      elevation={0}
      sx={{
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        transition: "all 200ms",
        "&:hover": {
          borderColor: "primary.main",
          transform: "translateY(-2px)",
          boxShadow: 4,
        },
      }}
    >
      <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
        <Stack direction="row" gap={1.5}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              color: "primary.main",
              background: (t) =>
                t.palette.mode === "dark"
                  ? "linear-gradient(135deg, rgba(6,182,212,0.18) 0%, rgba(16,185,129,0.08) 100%)"
                  : "linear-gradient(135deg, rgba(6,182,212,0.12) 0%, rgba(16,185,129,0.06) 100%)",
            }}
          >
            <ArticleRoundedIcon fontSize="small" />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 700, color: "text.primary" }}
              noWrap
            >
              {title}
            </Typography>
            <Typography
              variant="body2"
              sx={{
                mt: 0.5,
                color: "text.secondary",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {summary}
            </Typography>
            <Stack
              direction="row"
              alignItems="center"
              gap={1.25}
              flexWrap="wrap"
              sx={{ mt: 1.5 }}
            >
              <Chip
                label={`${riskLevel} Risk`}
                size="small"
                color={riskColors[riskLevel] ?? "default"}
                sx={{ fontWeight: 700, letterSpacing: "0.04em" }}
              />
              <Stack direction="row" alignItems="center" gap={0.5}>
                <AccessTimeRoundedIcon
                  sx={{ fontSize: 14, color: "text.disabled" }}
                />
                <Typography variant="caption" sx={{ color: "text.disabled" }}>
                  {generatedAt}
                </Typography>
              </Stack>
            </Stack>
          </Box>
        </Stack>

        <Stack
          direction="row"
          gap={1}
          sx={{
            mt: 1.5,
            pt: 1.5,
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          <Button
            onClick={onView}
            size="small"
            endIcon={<ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />}
            sx={{
              color: "primary.main",
              textTransform: "none",
              fontWeight: 700,
              "&:hover": { bgcolor: "action.hover" },
            }}
          >
            View Report
          </Button>
          <Button
            onClick={onDownload}
            size="small"
            startIcon={<DownloadRoundedIcon sx={{ fontSize: 14 }} />}
            sx={{
              color: "text.secondary",
              textTransform: "none",
              fontWeight: 700,
            }}
          >
            Download
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
