"use client";

import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle, Info, XCircle } from "lucide-react";

interface AlertCardProps {
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  title: string;
  message: string;
  timestamp: string;
  read?: boolean;
  onMarkRead?: () => void;
  className?: string;
}

const severityConfig = {
  LOW: {
    icon: Info,
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/30",
    text: "text-emerald-400",
    glow: "shadow-glow-emerald",
  },
  MEDIUM: {
    icon: AlertTriangle,
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    text: "text-amber-400",
    glow: "",
  },
  HIGH: {
    icon: AlertTriangle,
    bg: "bg-orange-500/10",
    border: "border-orange-500/30",
    text: "text-orange-400",
    glow: "",
  },
  CRITICAL: {
    icon: XCircle,
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    text: "text-rose-400",
    glow: "shadow-glow-rose",
  },
};

export function AlertCard({
  severity,
  title,
  message,
  timestamp,
  read = false,
  onMarkRead,
  className,
}: AlertCardProps) {
  const config = severityConfig[severity];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        "glass-card-hover p-4 transition-all overflow-hidden rounded-xl",
        !read && "border-l-[3px]",
        !read && config.border,
        !read && config.glow,
        read && "opacity-60",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className={cn("p-2.5 rounded-xl shrink-0", config.bg)}>
          <Icon className={cn("w-5 h-5", config.text)} />
        </div>
        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold text-foreground truncate text-sm">{title}</h4>
            <span className={cn("alert-badge shrink-0", `alert-${severity.toLowerCase()}`)}>
              {severity}
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2 break-words">
            {message}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-2.5">
            <span className="text-xs text-muted-foreground">{timestamp}</span>
            {!read && onMarkRead && (
              <button
                onClick={onMarkRead}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium transition-colors"
              >
                Mark as read
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
