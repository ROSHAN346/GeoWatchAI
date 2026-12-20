"use client";

import { useEffect, useState, useMemo } from "react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ReportCard } from "@/components/ReportCard";
import { useToast } from "@/components/Toast";
import {
  Box,
  Stack,
  Typography,
  TextField,
  InputAdornment,
  Avatar,
  Card,
  CardContent,
  ToggleButtonGroup,
  ToggleButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Divider,
  CircularProgress,
  IconButton,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ArticleRoundedIcon from "@mui/icons-material/ArticleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import Grid from "@mui/material/Grid";

type Filter = "all" | "critical" | "high" | "medium" | "low";

export default function ReportsPage() {
  const { toast } = useToast();
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<Filter>("all");
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [viewingReport, setViewingReport] = useState<any>(null);
  const [viewLoading, setViewLoading] = useState(false);

  useEffect(() => {
    api.reports
      .list()
      .then((data) => setReports(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredReports = useMemo(
    () =>
      reports.filter((r) => {
        const matchesSearch =
          r.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.summary?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFilter =
          activeFilter === "all" || r.risk_level?.toLowerCase() === activeFilter;
        return matchesSearch && matchesFilter;
      }),
    [reports, searchQuery, activeFilter]
  );

  const counts = useMemo(
    () => ({
      all: reports.length,
      critical: reports.filter((r) => r.risk_level === "CRITICAL").length,
      high: reports.filter((r) => r.risk_level === "HIGH").length,
      medium: reports.filter((r) => r.risk_level === "MEDIUM").length,
      low: reports.filter((r) => r.risk_level === "LOW").length,
    }),
    [reports]
  );

  const handleView = async (id: string) => {
    setViewingId(id);
    setViewingReport(null);
    setViewLoading(true);
    try {
      const detail = await api.reports.get(id);
      setViewingReport(detail);
    } catch (err: any) {
      // Fallback to the summary already in the list
      const summary = reports.find((r) => String(r.id) === String(id));
      if (summary) {
        setViewingReport(summary);
      } else {
        toast("error", `Failed to load report: ${err?.message || err}`);
        setViewingId(null);
      }
    } finally {
      setViewLoading(false);
    }
  };

  const handleDownload = (report: any) => {
    try {
      const payload = JSON.stringify(report, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const safeName = String(report.title || "report")
        .replace(/[^a-z0-9]+/gi, "_")
        .toLowerCase();
      link.download = `geowatch_report_${report.id}_${safeName}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast("success", "Report downloaded");
    } catch (err: any) {
      toast("error", `Download failed: ${err?.message || err}`);
    }
  };

  return (
    <DashboardLayout title="Reports">
      <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2, md: 3 } }}>
        {/* Header */}
        <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={2} sx={{ mb: 3 }}>
          <Stack direction="row" alignItems="center" gap={2}>
            <Avatar
              aria-hidden="true"
              sx={{
                width: 48,
                height: 48,
                background:
                  "linear-gradient(135deg, rgba(6,182,212,0.2) 0%, rgba(139,92,246,0.12) 100%)",
                color: "primary.main",
              }}
            >
              <ArticleRoundedIcon />
            </Avatar>
            <Box>
              <Typography component="h1" variant="h5" sx={{ fontWeight: 800, color: "text.primary" }}>
                Environmental Reports
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                AI-powered analysis with weather context and recommendations
              </Typography>
            </Box>
          </Stack>
        </Stack>

        {/* Search & Filters */}
        <Stack
          direction={{ xs: "column", md: "row" }}
          gap={1.5}
          alignItems={{ md: "center" }}
          sx={{ mb: 3 }}
        >
          <TextField
            id="reports-search"
            name="search"
            placeholder="Search reports..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            size="small"
            fullWidth
            slotProps={{
              htmlInput: { "aria-label": "Search reports" },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon
                      aria-hidden="true"
                      sx={{ color: "text.secondary", fontSize: 18 }}
                    />
                  </InputAdornment>
                ),
              },
            }}
            sx={{
              maxWidth: { md: 360 },
              "& .MuiOutlinedInput-root": {
                bgcolor: "background.paper",
                borderRadius: 2,
              },
            }}
          />
          <ToggleButtonGroup
            value={activeFilter}
            exclusive
            aria-label="Filter reports by risk level"
            onChange={(_, v) => v && setActiveFilter(v)}
            sx={{
              flexWrap: "wrap",
              gap: 0.5,
              "& .MuiToggleButton-root": {
                border: 1,
                borderColor: "divider",
                borderRadius: 999,
                px: 1.75,
                py: 0.5,
                textTransform: "capitalize",
                fontWeight: 700,
                fontSize: "0.78rem",
                color: "text.secondary",
                "&.Mui-selected": {
                  bgcolor: "primary.main",
                  color: "common.white",
                  borderColor: "primary.main",
                },
              },
            }}
          >
            <ToggleButton value="all">All</ToggleButton>
            <ToggleButton value="critical">Critical</ToggleButton>
            <ToggleButton value="high">High</ToggleButton>
            <ToggleButton value="medium">Medium</ToggleButton>
            <ToggleButton value="low">Low</ToggleButton>
          </ToggleButtonGroup>
        </Stack>

        <Typography
          variant="caption"
          role="status"
          aria-live="polite"
          sx={{ color: "text.secondary", mb: 2, display: "block" }}
        >
          Showing{" "}
          <Typography component="span" sx={{ color: "text.primary", fontWeight: 700 }}>
            {filteredReports.length}
          </Typography>{" "}
          of{" "}
          <Typography component="span" sx={{ color: "text.primary", fontWeight: 700 }}>
            {reports.length}
          </Typography>{" "}
          reports
          <Box component="span" sx={{ ml: 1, display: "inline-block" }}>
            {Object.entries(counts).map(([k, v]) =>
              k !== "all" && v > 0 ? (
                <Chip
                  key={k}
                  label={`${v} ${k}`}
                  size="small"
                  variant="outlined"
                  sx={{ ml: 0.5, height: 22, fontSize: "0.7rem", textTransform: "capitalize" }}
                />
              ) : null
            )}
          </Box>
        </Typography>

        {loading ? (
          <Grid container spacing={2}>
            {[1, 2, 3].map((i) => (
              <Grid item xs={12} md={6} lg={4} key={i}>
                <Box sx={{ height: 200, bgcolor: "background.paper", borderRadius: 2, animation: "pulse 1.5s infinite" }} />
              </Grid>
            ))}
          </Grid>
        ) : filteredReports.length > 0 ? (
          <Grid container spacing={2}>
            {filteredReports.map((report) => (
              <Grid item xs={12} md={6} lg={4} key={report.id}>
                <ReportCard
                  title={report.title}
                  summary={report.summary || ""}
                  riskLevel={report.risk_level || "LOW"}
                  generatedAt={formatDate(report.generated_at)}
                  onView={() => handleView(String(report.id))}
                  onDownload={() => handleDownload(report)}
                />
              </Grid>
            ))}
          </Grid>
        ) : (
          <Card variant="outlined" sx={{ border: 1, borderColor: "divider", borderStyle: "dashed" }}>
            <CardContent sx={{ textAlign: "center", py: 6 }}>
              <Avatar
                sx={{
                  width: 56,
                  height: 56,
                  mx: "auto",
                  bgcolor: "background.default",
                  color: "text.secondary",
                  mb: 2,
                }}
              >
                <ArticleRoundedIcon fontSize="medium" />
              </Avatar>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "text.primary" }}>
                No reports found
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Try adjusting your search or filters
              </Typography>
            </CardContent>
          </Card>
        )}
      </Box>

      {/* Report detail dialog */}
      <Dialog
        open={viewingId !== null}
        onClose={() => {
          setViewingId(null);
          setViewingReport(null);
        }}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: { sx: { borderRadius: 3, border: 1, borderColor: "divider" } },
        }}
      >
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5, pr: 6 }}>
          <Avatar sx={{ bgcolor: "primary.main", color: "common.white", width: 40, height: 40 }}>
            <ArticleRoundedIcon fontSize="small" />
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }} noWrap>
              {viewingReport?.title || "Report"}
            </Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {viewingReport ? formatDate(viewingReport.generated_at) : ""}
            </Typography>
          </Box>
          <IconButton
            aria-label="Close report"
            onClick={() => {
              setViewingId(null);
              setViewingReport(null);
            }}
            sx={{ position: "absolute", top: 12, right: 12 }}
          >
            <CloseRoundedIcon fontSize="small" aria-hidden="true" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {viewLoading ? (
            <Stack alignItems="center" sx={{ py: 4 }} role="status" aria-live="polite">
              <CircularProgress size={32} aria-label="Loading report" />
              <Typography variant="caption" sx={{ mt: 2, color: "text.secondary" }}>
                Loading report…
              </Typography>
            </Stack>
          ) : viewingReport ? (
            <Stack gap={2}>
              <Stack direction="row" gap={1} flexWrap="wrap">
                <Chip
                  label={`${viewingReport.risk_level || "LOW"} Risk`}
                  size="small"
                  color={
                    (viewingReport.risk_level === "CRITICAL"
                      ? "error"
                      : viewingReport.risk_level === "HIGH" || viewingReport.risk_level === "MEDIUM"
                      ? "warning"
                      : "success") as "error" | "warning" | "success"
                  }
                  sx={{ fontWeight: 700 }}
                />
                {viewingReport.region_name && (
                  <Chip label={viewingReport.region_name} size="small" variant="outlined" />
                )}
              </Stack>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.75 }}>
                  Summary
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "pre-wrap" }}>
                  {viewingReport.summary || "No summary available."}
                </Typography>
              </Box>
              {viewingReport.content && (
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.75 }}>
                    Full Report
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "pre-wrap" }}>
                    {viewingReport.content}
                  </Typography>
                </Box>
              )}
              {Array.isArray(viewingReport.recommendations) &&
                viewingReport.recommendations.length > 0 && (
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.75 }}>
                      Recommendations
                    </Typography>
                    <Stack gap={0.75} component="ul" sx={{ m: 0, pl: 2.5 }}>
                      {viewingReport.recommendations.map((rec: string, i: number) => (
                        <Typography key={i} variant="body2" component="li" sx={{ color: "text.secondary" }}>
                          {rec}
                        </Typography>
                      ))}
                    </Stack>
                  </Box>
                )}
            </Stack>
          ) : (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Report not available.
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            onClick={() => {
              setViewingId(null);
              setViewingReport(null);
            }}
          >
            Close
          </Button>
          <Button
            variant="contained"
            startIcon={<DownloadRoundedIcon aria-hidden="true" />}
            disabled={!viewingReport}
            onClick={() => viewingReport && handleDownload(viewingReport)}
          >
            Download JSON
          </Button>
        </DialogActions>
      </Dialog>
    </DashboardLayout>
  );
}
