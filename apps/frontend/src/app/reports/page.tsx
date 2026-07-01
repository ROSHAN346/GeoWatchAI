"use client";

import { useEffect, useState } from "react";
// import { useAuth } from "@/contexts/AuthContext"; // TODO: use later when login is ready
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
// import { useRouter } from "next/navigation"; // TODO: use later when login is ready
import { DashboardLayout } from "@/components/DashboardLayout";
import { ReportCard } from "@/components/ReportCard";
import { cn } from "@/lib/utils";
import { Search, Filter, FileText, BarChart3 } from "lucide-react";

export default function ReportsPage() {
  // const { user, loading: authLoading } = useAuth(); // TODO: use later when login is ready
  // const router = useRouter(); // TODO: use later when login is ready
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");

  // TODO: use later when login is ready
  // useEffect(() => {
  //   if (!authLoading && !user) router.push("/login");
  // }, [user, authLoading, router]);

  useEffect(() => {
    // if (user) { // TODO: use later when login is ready
      api.reports
        .list()
        .then((data) => setReports(data))
        .catch(() => {})
        .finally(() => setLoading(false));
    // } // TODO: use later when login is ready
  }, []);

  const filteredReports = reports.filter((r) => {
    const matchesSearch =
      r.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.summary?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter =
      activeFilter === "all" || r.risk_level?.toLowerCase() === activeFilter;
    return matchesSearch && matchesFilter;
  });

  // TODO: use later when login is ready
  // if (authLoading || !user) {
  //   return (
  //     <div className="flex items-center justify-center min-h-screen bg-[#030712]">
  //       <div className="flex flex-col items-center gap-4">
  //         <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center animate-pulse-glow">
  //           <BarChart3 className="w-6 h-6 text-white" />
  //         </div>
  //         <div className="text-sm text-muted-foreground">Loading reports...</div>
  //       </div>
  //     </div>
  //   );
  // }

  return (
    <DashboardLayout title="Reports">
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row gap-3 animate-fade-in-up">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search reports..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-500/40 focus:ring-1 focus:ring-cyan-500/20 transition-all"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <Filter className="w-4 h-4 text-muted-foreground shrink-0" />
            <div className="flex gap-1.5">
              {["all", "critical", "high", "medium", "low"].map((f) => (
                <button
                  key={f}
                  onClick={() => setActiveFilter(f)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-medium capitalize whitespace-nowrap transition-all",
                    activeFilter === f
                      ? "bg-gradient-to-r from-cyan-500/20 to-emerald-500/10 text-cyan-400 border border-cyan-500/20"
                      : "bg-white/[0.03] text-muted-foreground hover:text-foreground hover:bg-white/[0.05] border border-transparent"
                  )}
                >
                  {f === "all" ? "All" : f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Reports Grid */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center animate-pulse-glow">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground animate-fade-in-up stagger-1">
              Showing <span className="text-foreground font-medium">{filteredReports.length}</span> of{" "}
              <span className="text-foreground font-medium">{reports.length}</span> reports
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredReports.map((report, i) => (
                <div key={report.id} className={cn("animate-fade-in-up", `stagger-${Math.min(i + 1, 6)}`)}>
                  <ReportCard
                    title={report.title}
                    summary={report.summary || ""}
                    riskLevel={report.risk_level || "LOW"}
                    generatedAt={formatDate(report.generated_at)}
                  />
                </div>
              ))}
            </div>
            {filteredReports.length === 0 && (
              <div className="flex flex-col items-center py-16 glass-card rounded-2xl">
                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-4">
                  <FileText className="w-8 h-8 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground font-medium">No reports found</p>
                <p className="text-sm text-muted-foreground/60 mt-1">Try adjusting your search or filters</p>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
