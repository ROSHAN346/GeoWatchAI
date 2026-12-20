"use client";

import { createContext, useContext, useMemo, useState, ReactNode, useEffect } from "react";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { buildTheme } from "@/theme/theme";

type ThemeMode = "dark" | "light";

interface ThemeCtx {
  mode: ThemeMode;
  toggle: () => void;
}

const ThemeToggleContext = createContext<ThemeCtx | undefined>(undefined);

export function useThemeMode() {
  const ctx = useContext(ThemeToggleContext);
  if (!ctx) throw new Error("useThemeMode must be used inside <ThemeRegistry>");
  return ctx;
}

const STORAGE_KEY = "geowatch.theme";

function readStored(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return "dark";
}

export default function ThemeRegistry({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMode(readStored());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    window.localStorage.setItem(STORAGE_KEY, mode);
  }, [mode, mounted]);

  const theme = useMemo(() => buildTheme(mode), [mode]);

  const ctxValue = useMemo<ThemeCtx>(
    () => ({
      mode,
      toggle: () => setMode((p) => (p === "dark" ? "light" : "dark")),
    }),
    [mode]
  );

  return (
    <ThemeToggleContext.Provider value={ctxValue}>
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </ThemeToggleContext.Provider>
  );
}
