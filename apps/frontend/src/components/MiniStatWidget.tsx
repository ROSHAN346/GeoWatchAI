"use client";

import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface MiniStatProps {
  label: string;
  value: string | number;
  change?: number;
  suffix?: string;
  color?: "cyan" | "emerald" | "violet" | "amber" | "rose";
}

const colorMap = {
  cyan: { bg: "bg-cyan-500/10", text: "text-cyan-400", glow: "glow-cyan" },
  emerald: { bg: "bg-emerald-500/10", text: "text-emerald-400", glow: "glow-emerald" },
  violet: { bg: "bg-violet-500/10", text: "text-violet-400", glow: "glow-violet" },
  amber: { bg: "bg-amber-500/10", text: "text-amber-400", glow: "" },
  rose: { bg: "bg-rose-500/10", text: "text-rose-400", glow: "glow-rose" },
};

export function MiniStat({ label, value, change, suffix = "", color = "cyan" }: MiniStatProps) {
  const colors = colorMap[color];

  return (
    <div className="flex items-center justify-between py-2">
      <div className="flex items-center gap-2">
        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", colors.bg)}>
          {change !== undefined && change > 0 && <TrendingUp className={cn("w-4 h-4", colors.text)} />}
          {change !== undefined && change < 0 && <TrendingDown className="w-4 h-4 text-rose-400" />}
          {change === undefined && <Minus className={cn("w-4 h-4", colors.text)} />}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-sm font-bold text-foreground">
            {value}{suffix}
          </div>
        </div>
      </div>
      {change !== undefined && (
        <div className={cn("text-xs font-semibold", change >= 0 ? "text-emerald-400" : "text-rose-400")}>
          {change >= 0 ? "+" : ""}{change}%
        </div>
      )}
    </div>
  );
}

export function MiniStatsWidget() {
  return (
    <div className="glass-widget p-4 animate-fade-in-up stagger-4">
      <div className="space-y-1 divide-y divide-white/5">
        <MiniStat label="Vegetation Health" value="87.3" change={2.4} suffix="%" color="emerald" />
        <MiniStat label="Water Coverage" value="12.1" change={-0.8} suffix="%" color="cyan" />
        <MiniStat label="Urban Expansion" value="3.2" change={1.1} suffix="%" color="violet" />
        <MiniStat label="Active Alerts" value="4" change={-12} suffix="" color="rose" />
      </div>
    </div>
  );
}
