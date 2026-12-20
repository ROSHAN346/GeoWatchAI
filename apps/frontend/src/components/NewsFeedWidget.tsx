"use client";

import {
  Box,
  Stack,
  Typography,
  Divider,
  Chip,
  IconButton,
} from "@mui/material";
import ArticleRoundedIcon from "@mui/icons-material/ArticleRounded";
import LaunchRoundedIcon from "@mui/icons-material/LaunchRounded";
import { FloatingWidget } from "./FloatingWidget";

const mockNews = [
  {
    title: "Amazon Deforestation Rate Drops 22% in Q2 2026",
    source: "reuters.com",
    time: "2h ago",
    category: "vegetation" as const,
  },
  {
    title: "New Satellite Constellation to Monitor Coastal Erosion",
    source: "spacenews.com",
    time: "5h ago",
    category: "water" as const,
  },
  {
    title: "AI-Powered Land Use Mapping Achieves 97% Accuracy",
    source: "nature.com",
    time: "8h ago",
    category: "urban" as const,
  },
  {
    title: "Coral Reef Recovery Observed in Great Barrier Reef Sector",
    source: "bbc.com",
    time: "12h ago",
    category: "water" as const,
  },
];

const categoryColor: Record<
  "vegetation" | "water" | "urban",
  "success" | "primary" | "info"
> = {
  vegetation: "success",
  water: "primary",
  urban: "info",
};

export function NewsFeedWidget() {
  return (
    <FloatingWidget
      title="Environment News"
      icon={<ArticleRoundedIcon sx={{ fontSize: 18 }} />}
      position="bl"
    >
      <Stack divider={<Divider flexItem />} sx={{ gap: 0 }}>
        {mockNews.map((article, i) => (
          <Stack
            key={i}
            direction="row"
            alignItems="flex-start"
            gap={1.5}
            py={1.25}
            sx={{
              cursor: "pointer",
              transition: "all 150ms",
              "&:hover": {
                "& .news-title": { color: "primary.main" },
                "& .news-arrow": { opacity: 1 },
              },
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography
                className="news-title"
                variant="body2"
                sx={{
                  fontWeight: 600,
                  color: "text.primary",
                  lineHeight: 1.3,
                  transition: "color 150ms",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {article.title}
              </Typography>
              <Stack
                direction="row"
                alignItems="center"
                gap={0.75}
                flexWrap="wrap"
                sx={{ mt: 0.75 }}
              >
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {article.source}
                </Typography>
                <Box
                  sx={{
                    width: 3,
                    height: 3,
                    borderRadius: "50%",
                    bgcolor: "text.disabled",
                  }}
                />
                <Typography variant="caption" sx={{ color: "text.disabled" }}>
                  {article.time}
                </Typography>
                <Chip
                  label={article.category}
                  size="small"
                  color={categoryColor[article.category]}
                  variant="outlined"
                  sx={{
                    height: 18,
                    fontSize: "0.65rem",
                    textTransform: "capitalize",
                    fontWeight: 700,
                    ml: "auto",
                  }}
                />
              </Stack>
            </Box>
            <IconButton
              size="small"
              className="news-arrow"
              sx={{
                opacity: 0,
                transition: "opacity 150ms",
                color: "primary.main",
                mt: -0.5,
              }}
            >
              <LaunchRoundedIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Stack>
        ))}
      </Stack>
    </FloatingWidget>
  );
}
