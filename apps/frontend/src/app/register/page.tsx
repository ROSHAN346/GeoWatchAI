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
  Link as MuiLink,
} from "@mui/material";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import PersonAddRoundedIcon from "@mui/icons-material/PersonAddRounded";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import NextLink from "next/link";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      await register(email, password, name);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const passwordTooShort = password.length > 0 && password.length < 6;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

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
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          width: 520,
          height: 520,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(16,185,129,0.18) 0%, transparent 70%)",
          top: "15%",
          right: "15%",
          filter: "blur(70px)",
          pointerEvents: "none",
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          width: 480,
          height: 480,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(139,92,246,0.16) 0%, transparent 70%)",
          bottom: "15%",
          left: "15%",
          filter: "blur(70px)",
          pointerEvents: "none",
        }}
      />

      <Card
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 480,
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
                Create your account
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Start monitoring Earth&apos;s surface with AI
              </Typography>
            </Stack>
          </Stack>

          <Stack
            component="form"
            onSubmit={handleSubmit}
            gap={2}
            aria-label="Create your GeoWatch account"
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
              id="register-name"
              name="name"
              label="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              required
              fullWidth
              autoComplete="name"
              autoFocus
            />
            <TextField
              id="register-email"
              name="email"
              type="email"
              label="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              fullWidth
              autoComplete="email"
              error={Boolean(error)}
            />
            <TextField
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              required
              fullWidth
              autoComplete="new-password"
              error={passwordTooShort || Boolean(error)}
              helperText={
                passwordTooShort
                  ? "Password must be at least 6 characters"
                  : "Minimum 6 characters"
              }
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
                        aria-controls="register-password"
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
            <TextField
              id="register-confirm-password"
              name="confirmPassword"
              type="password"
              label="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              required
              fullWidth
              autoComplete="new-password"
              error={passwordsMismatch}
              helperText={
                passwordsMismatch ? "Passwords do not match" : undefined
              }
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={loading}
              aria-busy={loading}
              startIcon={
                loading ? null : (
                  <PersonAddRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />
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
                {loading ? "Creating account…" : "Create account"}
              </Box>
              {!loading && (
                <ArrowForwardRoundedIcon
                  sx={{ fontSize: 18, ml: 0.5, opacity: 0.9 }}
                  aria-hidden="true"
                />
              )}
            </Button>
          </Stack>

          <Divider sx={{ my: 3 }} />

          <Typography
            variant="body2"
            sx={{ textAlign: "center", color: "text.secondary" }}
          >
            Already have an account?{" "}
            <MuiLink
              component={NextLink}
              href="/login"
              sx={{ fontWeight: 700 }}
            >
              Sign in
            </MuiLink>
          </Typography>
        </Box>
      </Card>
    </Box>
  );
}
