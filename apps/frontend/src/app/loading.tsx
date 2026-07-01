"use client";

import { Globe } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <Globe className="w-16 h-16 text-primary animate-spin" />
          <div className="absolute inset-0 w-16 h-16 border-4 border-primary/20 rounded-full" />
        </div>
        <div className="text-center">
          <h2 className="text-lg font-medium text-foreground">GeoWatch AI</h2>
          <p className="text-sm text-muted-foreground mt-1">Loading...</p>
        </div>
      </div>
    </div>
  );
}