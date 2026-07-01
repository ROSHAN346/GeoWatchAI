"use client";

import { useEffect, useState } from "react";
// import { useAuth } from "@/contexts/AuthContext"; // TODO: use later when login is ready
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
// import { useRouter } from "next/navigation"; // TODO: use later when login is ready
import { DashboardLayout } from "@/components/DashboardLayout";
import { AlertCard } from "@/components/AlertCard";
import { useToast } from "@/components/Toast";
import { cn } from "@/lib/utils";
import { CheckCheck, Filter, Trash2, Bell, AlertTriangle } from "lucide-react";

export default function AlertsPage() {
  // const { user, loading: authLoading } = useAuth(); // TODO: use later when login is ready
  // const router = useRouter(); // TODO: use later when login is ready
  const { toast } = useToast();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("all");

  // TODO: use later when login is ready
  // useEffect(() => {
  //   if (!authLoading && !user) router.push("/login");
  // }, [user, authLoading, router]);

  useEffect(() => {
    // if (user) { // TODO: use later when login is ready
      api.alerts
        .list()
        .then((data) => setAlerts(data))
        .catch(() => {})
        .finally(() => setLoading(false));
    // } // TODO: use later when login is ready
  }, []);

  const filteredAlerts = alerts.filter(
    (a) => activeFilter === "all" || a.severity?.toLowerCase() === activeFilter
  );

  const unreadCount = alerts.filter((a) => !a.read).length;

  const markAsRead = async (id: string) => {
    try {
      await api.alerts.markRead(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
      toast("success", "Alert marked as read");
    } catch {
      toast("error", "Failed to mark alert as read");
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.alerts.markAllRead();
      setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
      toast("success", "All alerts marked as read");
    } catch {
      toast("error", "Failed to mark alerts");
    }
  };

  const deleteAlert = async (id: string) => {
    try {
      await api.alerts.delete(id);
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      toast("success", "Alert deleted");
    } catch {
      toast("error", "Failed to delete alert");
    }
  };

  const filters = [
    { id: "all", label: "All", count: alerts.length },
    { id: "critical", label: "Critical", count: alerts.filter((a) => a.severity === "CRITICAL").length, color: "text-rose-400" },
    { id: "high", label: "High", count: alerts.filter((a) => a.severity === "HIGH").length, color: "text-orange-400" },
    { id: "medium", label: "Medium", count: alerts.filter((a) => a.severity === "MEDIUM").length, color: "text-amber-400" },
    { id: "low", label: "Low", count: alerts.filter((a) => a.severity === "LOW").length, color: "text-emerald-400" },
  ];

  // TODO: use later when login is ready
  // if (authLoading || !user) {
  //   return (
  //     <div className="flex items-center justify-center min-h-screen bg-[#030712]">
  //       <div className="flex flex-col items-center gap-4">
  //         <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center animate-pulse-glow">
  //           <AlertTriangle className="w-6 h-6 text-white" />
  //         </div>
  //         <div className="text-sm text-muted-foreground">Loading alerts...</div>
  //       </div>
  //     </div>
  //   );
  // }

  return (
    <DashboardLayout title="Alerts">
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-start sm:items-center justify-between animate-fade-in-up">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500/20 to-amber-500/10 flex items-center justify-center">
              <Bell className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">Alert Center</h2>
              {unreadCount > 0 && (
                <span className="badge badge-rose">{unreadCount} unread</span>
              )}
            </div>
          </div>
          <button
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl glass-card hover:bg-white/[0.06] text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-50 transition-all"
          >
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 animate-fade-in-up stagger-1">
          <Filter className="w-4 h-4 text-muted-foreground shrink-0" />
          <div className="flex gap-1.5">
            {filters.map((f) => (
              <button
                key={f.id}
                onClick={() => setActiveFilter(f.id)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all",
                  activeFilter === f.id
                    ? "bg-gradient-to-r from-cyan-500/20 to-emerald-500/10 text-cyan-400 border border-cyan-500/20"
                    : "bg-white/[0.03] text-muted-foreground hover:text-foreground hover:bg-white/[0.05] border border-transparent"
                )}
              >
                {f.label}
                <span className={cn(
                  "px-1.5 py-0.5 rounded-full text-[10px]",
                  activeFilter === f.id ? "bg-cyan-500/15" : "bg-white/5"
                )}>
                  {f.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Alert List */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center animate-pulse-glow">
              <Bell className="w-5 h-5 text-white" />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAlerts.map((alert, i) => (
              <div
                key={alert.id}
                className={cn("relative group animate-fade-in-up", `stagger-${Math.min(i + 1, 6)}`)}
              >
                <AlertCard
                  severity={alert.severity}
                  title={alert.type || "Alert"}
                  message={alert.message}
                  timestamp={formatDate(alert.created_at)}
                  read={alert.read}
                  onMarkRead={() => markAsRead(alert.id)}
                />
                <button
                  onClick={() => deleteAlert(alert.id)}
                  className="absolute top-4 right-4 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-rose-400 hover:bg-rose-500/10 active:opacity-100 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {filteredAlerts.length === 0 && (
              <div className="flex flex-col items-center py-16 glass-card rounded-2xl">
                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-4">
                  <Bell className="w-8 h-8 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground font-medium">No alerts found</p>
                <p className="text-sm text-muted-foreground/60 mt-1">All clear in this category</p>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
