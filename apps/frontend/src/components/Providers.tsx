"use client";

import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { RegionProvider } from "@/contexts/RegionContext";
import { ToastProvider } from "@/components/Toast";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RegionProvider>
          <ToastProvider>{children}</ToastProvider>
        </RegionProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}