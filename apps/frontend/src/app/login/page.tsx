"use client";

import { useState } from "react";
import {
  Box,
  Card,
  Stack,
  Typography,
  TextField,
  Button,
  InputAdornment,
  IconButton,
  Alert,
  Divider,
  Chip,
  Link as MuiLink,
} from "@mui/material";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import LoginRoundedIcon from "@mui/icons-material/LoginRounded";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import NextLink from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, authDisabled } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err: any) {
      const message = err?.message || "";
      setError(
        /failed to fetch|network|load failed/i.test(message)
          ? "Unable to reach the GeoWatch API. Check that the backend is running, or continue as a guest."
          : message || "Login failed"
      );
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    setEmail("admin@geowatch.ai");
    setPassword("admin123");
    setError("");
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
        px: 2,
        py: 4,
      }}
    >
      {/* Decorative gradient rings */}
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          width: 480,
          height: 480,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(6,182,212,0.18) 0%, transparent 70%)",
          top: "10%",
          left: "15%",
          filter: "blur(60px)",
          pointerEvents: "none",
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          width: 520,
          height: 520,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(16,185,129,0.16) 0%, transparent 70%)",
          bottom: "10%",
          right: "15%",
          filter: "blur(70px)",
          pointerEvents: "none",
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          width: 600,
          height: 600,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(139,92,246,0.12) 0%, transparent 70%)",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          filter: "blur(80px)",
          pointerEvents: "none",
        }}
      />

      <Card
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 460,
          position: "relative",
          zIndex: 1,
          backdropFilter: "blur(20px)",
          border: 1,
          borderColor: "divider",
          bgcolor: (t) =>
            t.palette.mode === "dark"
              ? "rgba(11, 17, 32, 0.72)"
              : "rgba(248, 250, 252, 0.86)",
        }}
      >
        <Box sx={{ p: { xs: 3, md: 4 } }}>
          {/* Brand */}
          <Stack alignItems="center" gap={2} sx={{ mb: 4 }}>
            <Box
              aria-hidden="true"
              sx={{
                width: 64,
                height: 64,
                borderRadius: 3,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "linear-gradient(135deg, #06b6d4 0%, #10b981 100%)",
                boxShadow: "0 6px 28px rgba(6, 182, 212, 0.4)",
                color: "common.white",
              }}
            >
              <PublicRoundedIcon sx={{ fontSize: 32 }} />
            </Box>
            <Stack alignItems="center" gap={0.5}>
              <Typography
                variant="h4"
                component="h1"
                sx={{
                  fontWeight: 800,
                  letterSpacing: "-0.025em",
                  color: "text.primary",
                }}
              >
                Geo
                <Box
                  component="span"
                  sx={{
                    background:
                      "linear-gradient(135deg, #06b6d4 0%, #10b981 100%)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  Watch
                </Box>
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                AI-Powered Geospatial Monitoring Platform
              </Typography>
            </Stack>
          </Stack>

          {authDisabled && (
            <Alert
              severity="info"
              variant="outlined"
              sx={{ borderRadius: 2, mb: 2.5 }}
            >
              Authentication is currently disabled. You can continue without
              signing in.
            </Alert>
          )}

          {/* Form */}
          <Stack
            component="form"
            onSubmit={handleSubmit}
            gap={2.25}
            aria-label="Sign in to GeoWatch"
          >
            {error && (
              <Alert
                role="alert"
                aria-live="assertive"
                severity="error"
                variant="outlined"
                sx={{ borderRadius: 2 }}
              >
                {error}
              </Alert>
            )}

            <TextField
              id="login-email"
              name="email"
              type="email"
              label="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@geowatch.ai"
              required
              fullWidth
              autoComplete="email"
              autoFocus
              error={Boolean(error)}
            />

            <TextField
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              fullWidth
              autoComplete="current-password"
              error={Boolean(error)}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword((v) => !v)}
                        edge="end"
                        size="small"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        aria-pressed={showPassword}
                        aria-controls="login-password"
                      >
                        {showPassword ? (
                          <VisibilityOffRoundedIcon fontSize="small" aria-hidden="true" />
                        ) : (
                          <VisibilityRoundedIcon fontSize="small" aria-hidden="true" />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={loading}
              aria-busy={loading}
              startIcon={
                loading ? null : (
                  <LoginRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />
                )
              }
              sx={{
                py: 1.4,
                fontWeight: 700,
                fontSize: "0.95rem",
                mt: 0.5,
              }}
            >
              <Box component="span" aria-live="polite">
                {loading ? "Signing in…" : "Sign in"}
              </Box>
              {!loading && (
                <ArrowForwardRoundedIcon
                  sx={{ fontSize: 18, ml: 0.5, opacity: 0.9 }}
                  aria-hidden="true"
                />
              )}
            </Button>

            {authDisabled && (
              <Button
                type="button"
                variant="outlined"
                size="large"
                onClick={() => router.push("/dashboard")}
                sx={{ py: 1.25, fontWeight: 700, fontSize: "0.9rem" }}
              >
                Continue as Guest
              </Button>
            )}
          </Stack>

          <Divider sx={{ my: 3 }}>
            <Typography
              variant="caption"
              sx={{ px: 1, color: "text.secondary", fontWeight: 600 }}
            >
              OR
            </Typography>
          </Divider>

          <Typography
            variant="body2"
            sx={{ textAlign: "center", color: "text.secondary" }}
          >
            Don&apos;t have an account?{" "}
            <MuiLink
              component={NextLink}
              href="/register"
              sx={{ fontWeight: 700 }}
            >
              Sign up
            </MuiLink>
          </Typography>
        </Box>

        <Box
          sx={{
            px: 3,
            pb: 3,
            pt: 1,
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            gap={1.5}
            sx={{
              p: 1.5,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: (t) =>
                t.palette.mode === "dark"
                  ? "rgba(255,255,255,0.03)"
                  : "rgba(0,0,0,0.03)",
            }}
          >
            <Box
              aria-hidden="true"
              sx={{
                width: 32,
                height: 32,
                flexShrink: 0,
                borderRadius: 1.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: "primary.main",
                color: "common.white",
                fontSize: "0.85rem",
                fontWeight: 800,
              }}
            >
              D
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Demo Credentials
              </Typography>
              <Stack
                direction="row"
                alignItems="center"
                flexWrap="wrap"
                gap={0.5}
                sx={{ mt: 0.25 }}
              >
                <Chip
                  label="admin@geowatch.ai"
                  size="small"
                  variant="outlined"
                  sx={{
                    fontFamily: "monospace",
                    fontSize: "0.72rem",
                    maxWidth: "100%",
                  }}
                />
                <Typography
                  variant="caption"
                  aria-hidden="true"
                  sx={{ color: "text.disabled" }}
                >
                  /
                </Typography>
                <Chip
                  label="admin123"
                  size="small"
                  variant="outlined"
                  color="primary"
                  sx={{ fontFamily: "monospace", fontSize: "0.72rem" }}
                />
              </Stack>
              <Button
                size="small"
                onClick={fillDemoCredentials}
                sx={{
                  mt: 0.75,
                  px: 0,
                  minWidth: 0,
                  textTransform: "none",
                  fontWeight: 700,
                  fontSize: "0.72rem",
                }}
              >
                Fill demo credentials
              </Button>
            </Box>
          </Stack>
        </Box>
      </Card>
    </Box>
  );
}
