"use client";

import {
  Snackbar,
  Alert as MuiAlert,
  Stack,
  IconButton,
  Typography,
} from "@mui/material";
import { createContext, useContext, useState, useCallback, ReactNode } from "react";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ErrorRoundedIcon from "@mui/icons-material/ErrorRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import InfoRoundedIcon from "@mui/icons-material/InfoRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";

type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContextType {
  toast: (type: ToastType, message: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const severityMap = {
  success: "success" as const,
  error: "error" as const,
  warning: "warning" as const,
  info: "info" as const,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((type: ToastType, message: string) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, type, message }]);
  }, []);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <Snackbar
        open={toasts.length > 0}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        sx={{ "& .MuiSnackbar-root": { p: 0 }, zIndex: (t) => t.zIndex.snackbar + 10 }}
      >
        <Stack gap={1.25} sx={{ maxWidth: 380 }}>
          {toasts.map((t) => (
            <MuiAlert
              key={t.id}
              severity={severityMap[t.type]}
              variant="filled"
              iconMapping={{
                success: <CheckCircleRoundedIcon fontSize="small" />,
                error: <ErrorRoundedIcon fontSize="small" />,
                warning: <WarningAmberRoundedIcon fontSize="small" />,
                info: <InfoRoundedIcon fontSize="small" />,
              }}
              onClose={() => dismiss(t.id)}
              action={
                <IconButton
                  size="small"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(t.id)}
                  sx={{ color: "inherit", opacity: 0.8 }}
                >
                  <CloseRoundedIcon fontSize="small" aria-hidden="true" />
                </IconButton>
              }
              sx={{
                borderRadius: 2,
                boxShadow: 6,
                fontWeight: 600,
                backdropFilter: "blur(12px)",
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {t.message}
              </Typography>
            </MuiAlert>
          ))}
        </Stack>
      </Snackbar>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}
