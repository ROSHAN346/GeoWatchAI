"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { FloatingWidget } from "./FloatingWidget";

const timezones = [
  { city: "New Delhi", tz: "Asia/Kolkata", flag: "IN" },
  { city: "London", tz: "Europe/London", flag: "GB" },
  { city: "Tokyo", tz: "Asia/Tokyo", flag: "JP" },
  { city: "Washington", tz: "America/New_York", flag: "US" },
];

function WorldClockItem({ city, tz, flag }: { city: string; tz: string; flag: string }) {
  const [time, setTime] = useState("");

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const formatted = now.toLocaleTimeString("en-US", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
      setTime(formatted);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [tz]);

  return (
    <div className="flex items-center gap-3 py-2">
      <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-xs">
        {flag}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-muted-foreground">{city}</div>
        <div className="text-sm font-mono font-semibold text-foreground tabular-nums">
          {time}
        </div>
      </div>
    </div>
  );
}

export function WorldClockWidget() {
  return (
    <FloatingWidget title="World Clock" icon={<Clock className="w-4 h-4" />} position="tr">
      <div className="space-y-1 divide-y divide-white/5">
        {timezones.map((tz) => (
          <WorldClockItem key={tz.tz} {...tz} />
        ))}
      </div>
    </FloatingWidget>
  );
}
