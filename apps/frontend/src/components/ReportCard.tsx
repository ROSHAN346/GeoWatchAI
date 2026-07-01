"use client";

import { cn } from "@/lib/utils";
import { FileText, Clock, ArrowRight, Download } from "lucide-react";

interface ReportCardProps {
  title: string;
  summary: string;
  riskLevel: string;
  generatedAt: string;
  onView?: () => void;
  onDownload?: () => void;
  className?: string;
}

const riskColors: Record<string, string> = {
  LOW: "bg-emerald-500/15 text-emerald-400",
  MEDIUM: "bg-amber-500/15 text-amber-400",
  HIGH: "bg-orange-500/15 text-orange-400",
  CRITICAL: "bg-rose-500/15 text-rose-400",
};

export function ReportCard({
  title,
  summary,
  riskLevel,
  generatedAt,
  onView,
  onDownload,
  className,
}: ReportCardProps) {
  return (
    <div className={cn(
      "glass-card-hover p-4 transition-all overflow-hidden rounded-xl group",
      className
    )}>
      <div className="flex gap-3">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500/15 to-emerald-500/10 shrink-0">
          <FileText className="w-5 h-5 text-cyan-400" />
        </div>
        <div className="flex-1 min-w-0 overflow-hidden">
          <h4 className="font-semibold text-foreground truncate text-sm group-hover:text-cyan-400 transition-colors">
            {title}
          </h4>
          <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2 break-words">
            {summary}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span
              className={cn(
                "inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0",
                riskColors[riskLevel] || riskColors.LOW
              )}
            >
              {riskLevel} Risk
            </span>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3 shrink-0" />
              <span className="truncate">{generatedAt}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/5">
        <button
          onClick={onView}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition-colors shrink-0"
        >
          View Report
          <ArrowRight className="w-3 h-3" />
        </button>
        <button
          onClick={onDownload}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-white/5 rounded-lg transition-colors shrink-0"
        >
          <Download className="w-3 h-3" />
          Download
        </button>
      </div>
    </div>
  );
}
