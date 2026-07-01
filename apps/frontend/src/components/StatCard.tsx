"use client";

import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  className?: string;
}

export function StatCard({
  title,
  value,
  change,
  changeType = "neutral",
  icon: Icon,
  className,
}: StatCardProps) {
  return (
    <div className={cn("stat-card gradient-border overflow-hidden animate-fade-in-up", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground truncate font-medium">{title}</p>
          <p className="text-2xl md:text-3xl font-bold text-foreground mt-1.5 tabular-nums">
            {value}
          </p>
          {change && (
            <div className="flex items-center gap-1.5 mt-2">
              <span
                className={cn(
                  "text-xs font-semibold px-1.5 py-0.5 rounded-md",
                  changeType === "positive" && "bg-emerald-500/10 text-emerald-400",
                  changeType === "negative" && "bg-rose-500/10 text-rose-400",
                  changeType === "neutral" && "bg-white/5 text-muted-foreground"
                )}
              >
                {changeType === "positive" && "↑"}
                {changeType === "negative" && "↓"}
                {change}
              </span>
            </div>
          )}
        </div>
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500/15 to-emerald-500/10 shrink-0">
          <Icon className="w-5 h-5 text-cyan-400" />
        </div>
      </div>
    </div>
  );
}
