"use client";

import {
  createContext,
  useContext,
  useMemo,
  ReactNode,
  useSyncExternalStore,
  useCallback,
} from "react";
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
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getSnapshot(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" ? stored : "dark";
}

function getServerSnapshot(): ThemeMode {
  return "dark";
}

export default function ThemeRegistry({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback(() => {
    const next: ThemeMode = getSnapshot() === "dark" ? "light" : "dark";
    window.localStorage.setItem(STORAGE_KEY, next);
    listeners.forEach((cb) => cb());
  }, []);

  const theme = useMemo(() => buildTheme(mode), [mode]);

  const ctxValue = useMemo<ThemeCtx>(() => ({ mode, toggle }), [mode, toggle]);

  return (
    <ThemeToggleContext.Provider value={ctxValue}>
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </ThemeToggleContext.Provider>
  );
}
