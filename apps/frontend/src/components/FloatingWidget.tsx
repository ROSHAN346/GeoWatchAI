"use client";

import { X, Minus, Maximize2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface FloatingWidgetProps {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  position?: "tl" | "tr" | "bl" | "br";
  headerAction?: React.ReactNode;
  defaultMinimized?: boolean;
}

export function FloatingWidget({
  title,
  icon,
  children,
  className,
  position = "tl",
  headerAction,
  defaultMinimized = false,
}: FloatingWidgetProps) {
  const [minimized, setMinimized] = useState(defaultMinimized);

  return (
    <div
      className={cn(
        "map-widget animate-fade-in-up",
        position === "tl" && "map-widget-tl",
        position === "tr" && "map-widget-tr stagger-1",
        position === "bl" && "map-widget-bl stagger-2",
        position === "br" && "map-widget-br stagger-3",
        className
      )}
    >
      <div className={cn("glass-widget overflow-hidden", minimized && "max-h-[48px]")}>
        {/* Header */}
        <div className="widget-header cursor-pointer" onClick={() => setMinimized(!minimized)}>
          <div className="widget-header-title">
            {icon && <div className="widget-header-icon">{icon}</div>}
            <span>{title}</span>
          </div>
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {headerAction}
            <button
              onClick={() => setMinimized(!minimized)}
              className="p-1 rounded-lg hover:bg-white/5 text-muted-foreground hover:text-foreground transition-colors"
            >
              {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Content */}
        {!minimized && (
          <div className="p-4 max-h-[400px] overflow-y-auto scrollbar-thin">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
