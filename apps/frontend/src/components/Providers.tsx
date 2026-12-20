"use client";

import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider as LegacyThemeProvider } from "@/contexts/ThemeContext";
import { RegionProvider } from "@/contexts/RegionContext";
import { ToastProvider } from "@/components/Toast";
import { AuthGuard } from "@/components/AuthGuard";
import ThemeRegistry from "@/theme/ThemeRegistry";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeRegistry>
      <LegacyThemeProvider>
        <AuthProvider>
          <AuthGuard>
            <RegionProvider>
              <ToastProvider>{children}</ToastProvider>
            </RegionProvider>
          </AuthGuard>
        </AuthProvider>
      </LegacyThemeProvider>
    </ThemeRegistry>
  );
}
