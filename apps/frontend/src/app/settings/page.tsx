"use client";

import { useEffect, useState } from "react";
// import { useAuth } from "@/contexts/AuthContext"; // TODO: use later when login is ready
import { api } from "@/lib/api";
// import { useRouter } from "next/navigation"; // TODO: use later when login is ready
import { DashboardLayout } from "@/components/DashboardLayout";
import { useToast } from "@/components/Toast";
import { cn } from "@/lib/utils";
import { User, Bell, Globe, Shield, Save, CheckCircle } from "lucide-react";

const sections = [
  { id: "profile", label: "Profile", icon: User },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "regions", label: "Regions", icon: Globe },
  { id: "security", label: "Security", icon: Shield },
];

export default function SettingsPage() {
  // const { user, loading: authLoading } = useAuth(); // TODO: use later when login is ready
  // const router = useRouter(); // TODO: use later when login is ready
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState("profile");
  const [saved, setSaved] = useState(false);
  const [name, setName] = useState("User");
  const [email, setEmail] = useState("user@geowatch.ai");
  const [regions, setRegions] = useState<any[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");

  // TODO: use later when login is ready
  // useEffect(() => {
  //   if (!authLoading && !user) router.push("/login");
  // }, [user, authLoading, router]);

  useEffect(() => {
    // if (user) { // TODO: use later when login is ready
      // setName(user.name || ""); // TODO: use later when login is ready
      // setEmail(user.email || ""); // TODO: use later when login is ready
      api.regions.list().then(setRegions).catch(() => {});
    // } // TODO: use later when login is ready
  }, []);

  const handleSaveProfile = async () => {
    try {
      await api.auth.updateProfile({ name, email });
      setSaved(true);
      toast("success", "Profile updated");
      setTimeout(() => setSaved(false), 2000);
    } catch {
      toast("error", "Failed to update profile");
    }
  };

  const handleChangePassword = async () => {
    setPasswordMsg("");
    try {
      await api.auth.changePassword({ currentPassword, newPassword });
      setPasswordMsg("Password changed successfully");
      toast("success", "Password changed");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: any) {
      setPasswordMsg(err.message || "Failed to change password");
      toast("error", err.message || "Failed to change password");
    }
  };

  // TODO: use later when login is ready
  // if (authLoading || !user) {
  //   return (
  //     <div className="flex items-center justify-center min-h-screen bg-background">
  //       <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
  //     </div>
  //   );
  // }

  return (
    <DashboardLayout title="Settings">
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Mobile: horizontal scrollable tabs */}
        <div className="md:hidden border-b border-border bg-card overflow-x-auto">
          <nav className="flex p-2 gap-1">
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveSection(s.id)}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap",
                  activeSection === s.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <s.icon className="w-4 h-4" /> {s.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Desktop: sidebar */}
        <div className="hidden md:block w-64 border-r border-border bg-card p-4">
          <nav className="space-y-1">
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveSection(s.id)}
                className={cn(
                  "flex items-center gap-3 w-full px-3 py-2.5 rounded-md text-sm",
                  activeSection === s.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <s.icon className="w-5 h-5" /> {s.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          {activeSection === "profile" && (
            <div className="max-w-2xl space-y-4 md:space-y-6">
              <h2 className="text-lg font-medium text-foreground">Profile Settings</h2>
              <div className="glass-card p-4 md:p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-md bg-muted border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Email</label>
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-md bg-muted border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <button
                  onClick={handleSaveProfile}
                  className="flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
                >
                  {saved ? <><CheckCircle className="w-4 h-4" /> Saved!</> : <><Save className="w-4 h-4" /> Save Changes</>}
                </button>
              </div>
            </div>
          )}

          {activeSection === "regions" && (
            <div className="max-w-2xl space-y-4 md:space-y-6">
              <h2 className="text-lg font-medium text-foreground">Monitored Regions</h2>
              <div className="glass-card p-4 md:p-6 space-y-4">
                {regions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No regions yet. Create one from the Map page.</p>
                ) : (
                  regions.map((r) => (
                    <div key={r.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                          <Globe className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">{r.name}</p>
                          <p className="text-xs text-muted-foreground">{r.area ? `${r.area} km²` : "Area not set"}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeSection === "notifications" && (
            <div className="max-w-2xl space-y-4 md:space-y-6">
              <h2 className="text-lg font-medium text-foreground">Notification Settings</h2>
              <div className="glass-card p-4 md:p-6 space-y-4">
                {[
                  { label: "Email Notifications", desc: "Receive alerts via email", enabled: true },
                  { label: "Dashboard Notifications", desc: "Show alerts in dashboard", enabled: true },
                  { label: "Weekly Summary", desc: "Receive weekly digest", enabled: false },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between py-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <div className={cn("relative w-11 h-6 rounded-full cursor-pointer transition-colors", item.enabled ? "bg-primary" : "bg-muted")}>
                      <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-white transition-transform", item.enabled ? "left-6" : "left-1")} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === "security" && (
            <div className="max-w-2xl space-y-4 md:space-y-6">
              <h2 className="text-lg font-medium text-foreground">Security Settings</h2>
              <div className="glass-card p-4 md:p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Current Password</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-md bg-muted border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-md bg-muted border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                {passwordMsg && (
                  <p className={cn("text-sm", passwordMsg.includes("success") ? "text-vegetation" : "text-destructive")}>
                    {passwordMsg}
                  </p>
                )}
                <button
                  onClick={handleChangePassword}
                  className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
                >
                  Change Password
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}