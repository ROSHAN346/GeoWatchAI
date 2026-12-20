"use client";

import { Chip } from "@mui/material";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "secondary" | "success" | "warning" | "danger" | "info";
  className?: string;
}

const variantMap = {
  default: { color: "default" as const, variant: "filled" as const },
  secondary: { color: "secondary" as const, variant: "filled" as const },
  success: { color: "success" as const, variant: "filled" as const },
  warning: { color: "warning" as const, variant: "filled" as const },
  danger: { color: "error" as const, variant: "filled" as const },
  info: { color: "info" as const, variant: "filled" as const },
};

export function Badge({ children, variant = "default" }: BadgeProps) {
  const cfg = variantMap[variant];
  return (
    <Chip
      label={children}
      color={cfg.color}
      variant={cfg.variant}
      size="small"
      sx={{
        fontWeight: 700,
        letterSpacing: "0.02em",
        borderRadius: 999,
      }}
    />
  );
}
