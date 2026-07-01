"use client";

import { useState, createContext, useContext } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Navbar } from "@/components/Navbar";

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export function DashboardLayout({ children, title }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-[#030712]">
      {/* Sidebar - fixed, z-50, always above everything */}
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main area - pushed right by sidebar width on desktop */}
      <div className="flex-1 flex flex-col overflow-hidden lg:ml-[260px]">
        {/* Navbar - relative to sit above map */}
        <div className="relative z-20 shrink-0">
          <Navbar title={title} onMenuClick={() => setSidebarOpen(true)} />
        </div>

        {/* Content - map + widgets live here, z-0 for map, z-10 for widgets */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {children}
        </div>
      </div>
    </div>
  );
}
