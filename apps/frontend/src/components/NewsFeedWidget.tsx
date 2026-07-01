"use client";

import { Newspaper, ExternalLink } from "lucide-react";
import { FloatingWidget } from "./FloatingWidget";

const mockNews = [
  {
    title: "Amazon Deforestation Rate Drops 22% in Q2 2026",
    source: "reuters.com",
    time: "2h ago",
    category: "vegetation",
  },
  {
    title: "New Satellite Constellation to Monitor Coastal Erosion",
    source: "spacenews.com",
    time: "5h ago",
    category: "water",
  },
  {
    title: "AI-Powered Land Use Mapping Achieves 97% Accuracy",
    source: "nature.com",
    time: "8h ago",
    category: "urban",
  },
  {
    title: "Coral Reef Recovery Observed in Great Barrier Reef Sector",
    source: "bbc.com",
    time: "12h ago",
    category: "water",
  },
];

const categoryColors: Record<string, string> = {
  vegetation: "bg-emerald-500/15 text-emerald-400",
  water: "bg-cyan-500/15 text-cyan-400",
  urban: "bg-violet-500/15 text-violet-400",
};

export function NewsFeedWidget() {
  return (
    <FloatingWidget title="Environment News" icon={<Newspaper className="w-4 h-4" />} position="bl">
      <div className="space-y-3">
        {mockNews.map((article, i) => (
          <div
            key={i}
            className="flex items-start gap-3 py-2 border-b border-white/5 last:border-0 last:pb-0 group cursor-pointer"
          >
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-foreground group-hover:text-cyan-400 transition-colors line-clamp-2">
                {article.title}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] text-muted-foreground">{article.source}</span>
                <span className="text-[10px] text-muted-foreground">·</span>
                <span className="text-[10px] text-muted-foreground">{article.time}</span>
                <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded-full ${categoryColors[article.category] || ""}`}>
                  {article.category}
                </span>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity mt-1 shrink-0" />
          </div>
        ))}
      </div>
    </FloatingWidget>
  );
}
