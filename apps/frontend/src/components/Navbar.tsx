"use client";

import { Bell, Search, Menu, ChevronDown, Globe, AlertTriangle, Sun, Moon } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useRegion } from "@/contexts/RegionContext";
import { cn } from "@/lib/utils";

interface NavbarProps {
  title?: string;
  onMenuClick?: () => void;
}

export function Navbar({ title, onMenuClick }: NavbarProps) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { selectedRegion, regions, setSelectedRegion } = useRegion();
  const [regionOpen, setRegionOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (regionRef.current && !regionRef.current.contains(e.target as Node)) {
        setRegionOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <header className="navbar sticky top-0 z-30">
      {/* Left */}
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            onClick={onMenuClick}
            className="p-2 rounded-xl hover:bg-white/5 lg:hidden"
          >
            <Menu className="w-5 h-5 text-muted-foreground" />
          </button>
        )}

        {/* Search */}
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search regions, reports..."
            className="w-72 h-10 pl-10 pr-4 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-500/40 focus:ring-1 focus:ring-cyan-500/20 transition-all"
          />
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Region Selector */}
        <div ref={regionRef} className="relative hidden sm:block">
          <button
            onClick={() => setRegionOpen(!regionOpen)}
            className="flex items-center gap-2 h-9 px-3 rounded-xl bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08] transition-all text-sm"
          >
            <Globe className="w-4 h-4 text-cyan-400" />
            <span className="text-foreground max-w-[140px] truncate">
              {selectedRegion?.name || "Select Region"}
            </span>
            <ChevronDown className={cn("w-3.5 h-3.5 text-muted-foreground transition-transform", regionOpen && "rotate-180")} />
          </button>

          {regionOpen && (
            <div className="absolute top-full mt-2 right-0 w-56 glass-widget py-2 animate-fade-in-down">
              <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Select Region
              </div>
              {regions.map((region) => (
                <button
                  key={region.id}
                  onClick={() => {
                    setSelectedRegion(region);
                    setRegionOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-black/5 dark:hover:bg-white/5 transition-colors",
                    selectedRegion?.id === region.id && "bg-cyan-500/10 text-cyan-400"
                  )}
                >
                  <div className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="flex-1 text-left">{region.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2.5 rounded-xl hover:bg-white/5 dark:hover:bg-white/5 transition-colors"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? (
            <Sun className="w-[18px] h-[18px] text-muted-foreground hover:text-amber-400 transition-colors" />
          ) : (
            <Moon className="w-[18px] h-[18px] text-muted-foreground hover:text-violet-400 transition-colors" />
          )}
        </button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className="relative p-2.5 rounded-xl hover:bg-white/5 transition-colors"
          >
            <Bell className="w-[18px] h-[18px] text-muted-foreground" />
            <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-rose-500 text-[9px] font-bold text-white flex items-center justify-center shadow-glow-rose">
              7
            </span>
          </button>

          {notifOpen && (
            <div className="absolute top-full mt-2 right-0 w-80 glass-widget py-0 animate-fade-in-down overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                <span className="text-sm font-semibold text-foreground">Notifications</span>
                <span className="badge badge-rose">7 new</span>
              </div>
              <div className="max-h-80 overflow-y-auto scrollbar-thin">
                {[
                  { icon: AlertTriangle, color: "text-amber-400", title: "Deforestation alert", desc: "Unusual activity in Western Ghats sector 7", time: "2m ago" },
                  { icon: Bell, color: "text-cyan-400", title: "Report ready", desc: "Monthly analysis report for Sundarbans", time: "15m ago" },
                  { icon: Globe, color: "text-emerald-400", title: "Satellite pass", desc: "New imagery available for Thar Desert", time: "1h ago" },
                ].map((n, i) => (
                  <div key={i} className="flex items-start gap-3 px-4 py-3 hover:bg-white/[0.03] transition-colors border-b border-white/[0.03] last:border-0">
                    <div className={cn("mt-0.5 w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center", n.color)}>
                      <n.icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground">{n.title}</div>
                      <div className="text-xs text-muted-foreground truncate">{n.desc}</div>
                    </div>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">{n.time}</span>
                  </div>
                ))}
              </div>
              <div className="px-4 py-2.5 border-t border-white/5">
                <button className="w-full text-center text-xs text-cyan-400 hover:text-cyan-300 font-medium">
                  View all notifications
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User */}
        <div className="flex items-center gap-2 pl-2 border-l border-white/5">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 to-violet-500 flex items-center justify-center text-white text-sm font-bold cursor-pointer shadow-glow-sm hover:shadow-glow-md transition-shadow">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>
        </div>
      </div>
    </header>
  );
}
