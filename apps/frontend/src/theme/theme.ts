"use client";

import { createTheme, alpha, ThemeOptions } from "@mui/material/styles";

const tokens = {
  cyan: {
    50: "#ecfeff",
    100: "#cffafe",
    200: "#a5f3fc",
    300: "#67e8f9",
    400: "#22d3ee",
    500: "#06b6d4",
    600: "#0891b2",
    700: "#0e7490",
    800: "#155e75",
    900: "#164e63",
  },
  emerald: {
    400: "#34d399",
    500: "#10b981",
    600: "#059669",
  },
  violet: {
    400: "#a78bfa",
    500: "#8b5cf6",
    600: "#7c3aed",
  },
  rose: {
    400: "#fb7185",
    500: "#f43f5e",
    600: "#e11d48",
  },
  amber: {
    400: "#fbbf24",
    500: "#f59e0b",
    600: "#d97706",
  },
  slate: {
    50: "#f8fafc",
    100: "#f1f5f9",
    200: "#e2e8f0",
    300: "#cbd5e1",
    400: "#94a3b8",
    500: "#64748b",
    600: "#475569",
    700: "#334155",
    800: "#1e293b",
    900: "#0f172a",
    950: "#020617",
  },
  navy: {
    950: "#030712",
    900: "#0b1120",
    800: "#111827",
    700: "#1f2937",
  },
};

const sharedTypography: ThemeOptions["typography"] = {
  fontFamily:
    '"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif',
  h1: { fontWeight: 700, letterSpacing: "-0.02em" },
  h2: { fontWeight: 700, letterSpacing: "-0.02em" },
  h3: { fontWeight: 700, letterSpacing: "-0.015em" },
  h4: { fontWeight: 700, letterSpacing: "-0.01em" },
  h5: { fontWeight: 600, letterSpacing: "-0.01em" },
  h6: { fontWeight: 600, letterSpacing: "-0.005em" },
  button: { fontWeight: 600, textTransform: "none", letterSpacing: 0 },
};

const baseComponents = {
  MuiCssBaseline: {
    styleOverrides: {
      body: {
        backgroundImage:
          "radial-gradient(at 0% 0%, rgba(6,182,212,0.08) 0px, transparent 50%), radial-gradient(at 100% 100%, rgba(139,92,246,0.06) 0px, transparent 50%)",
        backgroundAttachment: "fixed",
      },
      "*::-webkit-scrollbar": { width: 8, height: 8 },
      "*::-webkit-scrollbar-track": { background: "transparent" },
      "*::-webkit-scrollbar-thumb": {
        background: alpha("#94a3b8", 0.25),
        borderRadius: 4,
      },
      "*::-webkit-scrollbar-thumb:hover": {
        background: alpha("#94a3b8", 0.4),
      },
    },
  },
  MuiPaper: {
    styleOverrides: {
      root: {
        backgroundImage: "none",
      },
    },
  },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: { borderRadius: 10, fontWeight: 600 },
      containedPrimary: {
        background: `linear-gradient(135deg, ${tokens.cyan[500]} 0%, ${tokens.emerald[500]} 100%)`,
        "&:hover": {
          background: `linear-gradient(135deg, ${tokens.cyan[600]} 0%, ${tokens.emerald[600]} 100%)`,
        },
      },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: { fontWeight: 600, letterSpacing: "0.01em" },
    },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: {
        backgroundColor: alpha("#0b1120", 0.92),
        border: `1px solid ${alpha("#94a3b8", 0.2)}`,
        fontSize: 12,
        backdropFilter: "blur(8px)",
      },
    },
  },
};

const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: tokens.cyan[500],
      light: tokens.cyan[300],
      dark: tokens.cyan[700],
      contrastText: "#ffffff",
    },
    secondary: {
      main: tokens.emerald[500],
      light: tokens.emerald[400],
      dark: tokens.emerald[600],
      contrastText: "#ffffff",
    },
    error: {
      main: tokens.rose[500],
      light: tokens.rose[400],
      dark: tokens.rose[600],
    },
    warning: {
      main: tokens.amber[500],
      light: tokens.amber[400],
      dark: tokens.amber[600],
    },
    info: {
      main: tokens.violet[500],
      light: tokens.violet[400],
      dark: tokens.violet[600],
    },
    success: {
      main: tokens.emerald[500],
      light: tokens.emerald[400],
      dark: tokens.emerald[600],
    },
    background: {
      default: tokens.navy[950],
      paper: alpha(tokens.slate[900], 0.7),
    },
    text: {
      primary: tokens.slate[100],
      secondary: tokens.slate[400],
      disabled: tokens.slate[600],
    },
    divider: alpha("#94a3b8", 0.12),
  },
  shape: { borderRadius: 12 },
  typography: sharedTypography,
  components: {
    ...baseComponents,
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: alpha(tokens.navy[900], 0.72),
          backgroundImage: "none",
          backdropFilter: "blur(14px)",
          borderBottom: `1px solid ${alpha("#94a3b8", 0.08)}`,
          boxShadow: "none",
          color: tokens.slate[100],
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: alpha(tokens.navy[900], 0.85),
          backgroundImage: "none",
          backdropFilter: "blur(18px)",
          borderRight: `1px solid ${alpha("#94a3b8", 0.08)}`,
        },
      },
    },
  },
});

const lightTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: tokens.cyan[600],
      light: tokens.cyan[400],
      dark: tokens.cyan[800],
      contrastText: "#ffffff",
    },
    secondary: {
      main: tokens.emerald[600],
      light: tokens.emerald[500],
      dark: tokens.emerald[600],
      contrastText: "#ffffff",
    },
    error: {
      main: tokens.rose[600],
    },
    warning: {
      main: tokens.amber[600],
    },
    info: {
      main: tokens.violet[600],
    },
    success: {
      main: tokens.emerald[600],
    },
    background: {
      default: "#f8fafc",
      paper: "rgba(255, 255, 255, 0.85)",
    },
    text: {
      primary: tokens.slate[900],
      secondary: tokens.slate[600],
    },
    divider: alpha(tokens.slate[500], 0.12),
  },
  shape: { borderRadius: 12 },
  typography: sharedTypography,
  components: baseComponents,
});

export function buildTheme(mode: "dark" | "light") {
  return mode === "dark" ? darkTheme : lightTheme;
}

export const severityColors = {
  LOW: { color: tokens.emerald[500], bg: alpha(tokens.emerald[500], 0.12) },
  MEDIUM: { color: tokens.amber[500], bg: alpha(tokens.amber[500], 0.12) },
  HIGH: { color: tokens.amber[600], bg: alpha(tokens.amber[600], 0.12) },
  CRITICAL: { color: tokens.rose[500], bg: alpha(tokens.rose[500], 0.12) },
};
