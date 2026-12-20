"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { Box, CircularProgress, Typography } from "@mui/material";

const PUBLIC_ROUTES = new Set(["/login", "/register"]);

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, authDisabled } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isPublicRoute = pathname ? PUBLIC_ROUTES.has(pathname) : false;

  useEffect(() => {
    if (authDisabled) return;
    if (!loading && !user && !isPublicRoute) {
      router.push("/login");
    }
  }, [authDisabled, user, loading, router, isPublicRoute]);

  if (authDisabled) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "background.default",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
        }}
      >
        <CircularProgress size={32} thickness={4} />
        <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 600 }}>
          Initializing GeoWatch
        </Typography>
      </Box>
    );
  }

  if (!user && !isPublicRoute) {
    return null;
  }

  return <>{children}</>;
}
