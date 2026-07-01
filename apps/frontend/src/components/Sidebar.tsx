"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Map,
  FileText,
  Bell,
  Settings,
  Globe,
  ChevronLeft,
  ChevronRight,
  X,
  Satellite,
  BarChart3,
  Layers,
  Shield,
  Clock,
  TrendingUp,
  MapPin,
} from "lucide-react";
import { useState, useEffect } from "react";
// import { useAuth } from "@/contexts/AuthContext"; // TODO: use later when login is ready
import { FaLinkedinIn, FaXTwitter, FaEnvelope } from "react-icons/fa6";
import { FiEdit3 } from "react-icons/fi";

const navSections = [
  {
    label: "Monitoring",
    items: [
      { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { name: "Map View", href: "/map", icon: Map },
    ],
  },
  {
    label: "Analysis",
    items: [
      { name: "Reports", href: "/reports", icon: FileText, badge: 3 },
      { name: "Satellite", href: "/map", icon: Satellite },
    ],
  },
  {
    label: "System",
    items: [
      { name: "Alerts", href: "/alerts", icon: Bell, badge: 7 },
      { name: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({ open = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  // const { user } = useAuth(); // TODO: use later when login is ready
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (onClose) onClose();
  }, [pathname]);

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          "sidebar fixed inset-y-0 left-0 z-50 transition-all duration-300",
          "hidden lg:flex",
          collapsed ? "lg:w-[72px]" : "lg:w-[260px]",
          open && "!flex fixed inset-y-0 left-0 w-[260px]"
        )}
      >
        <div className="flex flex-col h-full w-full">
          {/* Logo */}
          <div className="flex items-center gap-3 px-5 h-16 border-b border-white/5">
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-emerald-500 shadow-glow-sm">
              <Globe className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="flex flex-col">
                <span className="font-bold text-[15px] text-white tracking-tight">
                  GeoWatch
                </span>
                <span className="text-[10px] text-cyan-400 font-medium tracking-wider uppercase">
                  AI Platform
                </span>
              </div>
            )}
            {onClose && (
              <button
                onClick={onClose}
                className="ml-auto p-1.5 rounded-lg hover:bg-white/5 lg:hidden"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4 space-y-5">
            {navSections.map((section) => (
              <div key={section.label}>
                {!collapsed && (
                  <div className="sidebar-section">{section.label}</div>
                )}
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        className={cn(
                          isActive ? "sidebar-item-active" : "sidebar-item",
                          collapsed && "justify-center px-0"
                        )}
                        title={collapsed ? item.name : undefined}
                      >
                        <item.icon className="w-[18px] h-[18px] shrink-0" />
                        {!collapsed && (
                          <>
                            <span className="text-[13px] font-medium flex-1">
                              {item.name}
                            </span>
                            {item.badge && (
                              <span className="badge badge-cyan">
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* User Section */}
          {!collapsed && (
            <div className="px-4 py-3 border-t border-white/5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 to-violet-500 flex items-center justify-center text-white text-sm font-bold shadow-glow-sm">
                  U
                  {/* {user?.name?.charAt(0)?.toUpperCase() || "U"} */}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white truncate">
                    User
                    {/* {user?.name || "User"} */}
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                    <FiEdit3 className="text-[10px]" />
                    user@geowatch.ai
                    {/* {user?.email || "user@geowatch.ai"} */}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-center gap-3 mt-3">
                <a
                  href="#"
                  className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-muted-foreground hover:text-[#0A66C2] hover:border-[#0A66C2]/40 hover:bg-[#0A66C2]/10 transition-all"
                  title="LinkedIn"
                >
                  <FaLinkedinIn className="text-lg" />
                </a>
                <a
                  href="#"
                  className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-muted-foreground hover:text-[#1DA1F2] hover:border-[#1DA1F2]/40 hover:bg-[#1DA1F2]/10 transition-all"
                  title="Twitter"
                >
                  <FaXTwitter className="text-lg" />
                </a>
                <a
                  href="#"
                  className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-muted-foreground hover:text-[#EA4335] hover:border-[#EA4335]/40 hover:bg-[#EA4335]/10 transition-all"
                  title="Email"
                >
                  <FaEnvelope className="text-lg" />
                </a>
              </div>
            </div>
          )}

          {/* Collapse Toggle */}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex items-center justify-center h-12 border-t border-white/5 text-muted-foreground hover:text-white hover:bg-white/5 transition-colors"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
