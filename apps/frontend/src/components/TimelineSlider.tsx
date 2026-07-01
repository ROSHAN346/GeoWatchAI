"use client";

import { cn } from "@/lib/utils";
import { Calendar, MapPin, Filter } from "lucide-react";

interface TimelineSliderProps {
  startDate: string;
  endDate: string;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  className?: string;
}

export function TimelineSlider({
  startDate,
  endDate,
  value,
  onChange,
  className,
}: TimelineSliderProps) {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  const range = end - start;

  const leftPercent = ((value[0] - start) / range) * 100;
  const rightPercent = ((value[1] - start) / range) * 100;

  return (
    <div className={cn("glass-card p-4", className)}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="w-4 h-4" />
          <span>Timeline</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-foreground font-medium">
            {new Date(value[0]).toLocaleDateString("en-US", {
              month: "short",
              year: "numeric",
            })}
          </span>
          <span className="text-muted-foreground">to</span>
          <span className="text-foreground font-medium">
            {new Date(value[1]).toLocaleDateString("en-US", {
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
      </div>

      <div className="relative h-2 bg-muted rounded-full">
        <div
          className="absolute h-full bg-primary rounded-full"
          style={{
            left: `${leftPercent}%`,
            width: `${rightPercent - leftPercent}%`,
          }}
        />
        <input
          type="range"
          min={start}
          max={end}
          value={value[0]}
          onChange={(e) => onChange([Number(e.target.value), value[1]])}
          className="absolute w-full h-2 opacity-0 cursor-pointer"
          style={{ zIndex: 2 }}
        />
        <input
          type="range"
          min={start}
          max={end}
          value={value[1]}
          onChange={(e) => onChange([value[0], Number(e.target.value)])}
          className="absolute w-full h-2 opacity-0 cursor-pointer"
          style={{ zIndex: 3 }}
        />
      </div>

      <div className="flex justify-between mt-2 text-xs text-muted-foreground">
        <span>{startDate}</span>
        <span>{endDate}</span>
      </div>
    </div>
  );
}