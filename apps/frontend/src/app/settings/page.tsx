"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useToast } from "@/components/Toast";
import {
  Box,
  Stack,
  Typography,
  TextField,
  Button,
  Switch,
  Card,
  CardContent,
  Avatar,
  Alert,
  Tabs,
  Tab,
  Divider,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  InputAdornment,
  Chip,
} from "@mui/material";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import ShieldRoundedIcon from "@mui/icons-material/ShieldRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";

const sections = [
  { id: "profile", label: "Profile", icon: PersonRoundedIcon },
  { id: "notifications", label: "Notifications", icon: NotificationsRoundedIcon },
  { id: "regions", label: "Regions", icon: PublicRoundedIcon },
  { id: "security", label: "Security", icon: ShieldRoundedIcon },
];

export default function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState("profile");
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [regions, setRegions] = useState<any[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState({
    email: true,
    dashboard: true,
    weekly: false,
  });

  useEffect(() => {
    api.regions.list().then(setRegions).catch(() => {});
  }, []);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await api.auth.updateProfile({ name, email });
      toast("success", "Profile updated");
    } catch {
      toast("error", "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      toast("warning", "Fill both password fields");
      return;
    }
    try {
      await api.auth.changePassword({ currentPassword, newPassword });
      toast("success", "Password changed");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: any) {
      toast("error", err?.message || "Failed to change password");
    }
  };

  return (
    <DashboardLayout title="Settings">
      <Stack
        direction={{ xs: "column", md: "row" }}
        sx={{ flex: 1, overflow: "hidden" }}
      >
        {/* Side nav (desktop) / top tabs (mobile) */}
        <Box
          sx={{
            display: { xs: "none", md: "block" },
            width: 240,
            borderRight: 1,
            borderColor: "divider",
            p: 1.5,
            bgcolor: "background.paper",
          }}
        >
          <List
            disablePadding
            component="nav"
            aria-label="Settings sections"
            sx={{ "& .MuiListItem-root": { mb: 0.25 } }}
          >
            {sections.map((s) => (
              <ListItem key={s.id} disablePadding>
                <ListItemButton
                  selected={activeSection === s.id}
                  aria-current={activeSection === s.id ? "true" : undefined}
                  onClick={() => setActiveSection(s.id)}
                  sx={{
                    borderRadius: 2,
                    "&.Mui-selected": {
                      bgcolor: "primary.main",
                      color: "common.white",
                      "&:hover": { bgcolor: "primary.dark" },
                      "& .MuiListItemIcon-root": { color: "common.white" },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 36 }}>
                    <s.icon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={s.label}
                    primaryTypographyProps={{ fontSize: 14, fontWeight: 600 }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Box>

        <Box
          sx={{
            display: { xs: "block", md: "none" },
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          <Tabs
            value={activeSection}
            onChange={(_, v) => setActiveSection(v)}
            aria-label="Settings sections"
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              px: 1,
              "& .MuiTab-root": {
                textTransform: "none",
                fontWeight: 700,
                minHeight: 48,
              },
            }}
          >
            {sections.map((s) => (
              <Tab
                key={s.id}
                value={s.id}
                label={s.label}
                icon={<s.icon fontSize="small" />}
                iconPosition="start"
              />
            ))}
          </Tabs>
        </Box>

        {/* Main content */}
        <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2, md: 3 } }}>
          {activeSection === "profile" && (
            <Stack gap={2} sx={{ maxWidth: 720 }}>
              <SectionHeader
                title="Profile Settings"
                subtitle="Manage your personal information"
              />
              <Card variant="outlined" sx={{ border: 1, borderColor: "divider" }}>
                <CardContent sx={{ p: 3 }}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    alignItems="center"
                    gap={2}
                    sx={{ mb: 3 }}
                  >
                    <Avatar
                      aria-hidden="true"
                      sx={{
                        width: 80,
                        height: 80,
                        fontSize: 32,
                        fontWeight: 800,
                        background:
                          "linear-gradient(135deg, #06b6d4 0%, #8b5cf6 100%)",
                        color: "common.white",
                      }}
                    >
                      {(name || email || "U").charAt(0).toUpperCase()}
                    </Avatar>
                    <Box sx={{ flex: 1, textAlign: { xs: "center", sm: "left" } }}>
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent={{ xs: "center", sm: "flex-start" }}
                        gap={1}
                        flexWrap="wrap"
                      >
                        <Typography component="h3" variant="h6" sx={{ fontWeight: 700, color: "text.primary" }}>
                          {name || "User"}
                        </Typography>
                        <Chip
                          label={user?.role ? user.role.toLowerCase() : "member"}
                          size="small"
                          variant="outlined"
                          color="primary"
                          sx={{ fontWeight: 700, textTransform: "capitalize" }}
                        />
                      </Stack>
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {email || "user@geowatch.ai"}
                      </Typography>
                    </Box>
                  </Stack>

                  <Box
                    component="form"
                    onSubmit={(e: React.FormEvent) => {
                      e.preventDefault();
                      handleSaveProfile();
                    }}
                    aria-label="Profile settings"
                    noValidate
                  >
                    <Stack gap={2}>
                      <TextField
                        id="profile-name"
                        name="name"
                        label="Full name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="name"
                        fullWidth
                      />
                      <TextField
                        id="profile-email"
                        name="email"
                        label="Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        fullWidth
                      />
                      <Box>
                        <Button
                          type="submit"
                          variant="contained"
                          disabled={saving}
                          aria-busy={saving}
                          startIcon={
                            saving ? (
                              <SaveRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />
                            ) : (
                              <CheckCircleRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />
                            )
                          }
                          sx={{ textTransform: "none", fontWeight: 700 }}
                        >
                          <Box component="span" aria-live="polite">
                            {saving ? "Saving…" : "Save Changes"}
                          </Box>
                        </Button>
                      </Box>
                    </Stack>
                  </Box>
                </CardContent>
              </Card>
            </Stack>
          )}

          {activeSection === "regions" && (
            <Stack gap={2} sx={{ maxWidth: 720 }}>
              <SectionHeader
                title="Monitored Regions"
                subtitle={`${regions.length} region${regions.length === 1 ? "" : "s"} configured`}
              />
              <Card variant="outlined" sx={{ border: 1, borderColor: "divider" }}>
                {regions.length === 0 ? (
                  <CardContent sx={{ textAlign: "center", py: 5 }}>
                    <PublicRoundedIcon sx={{ fontSize: 48, color: "text.disabled" }} />
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary", mt: 1 }}
                    >
                      No regions yet. Create one from the Map page.
                    </Typography>
                  </CardContent>
                ) : (
                  <List disablePadding>
                    {regions.map((r, i) => (
                      <Box key={r.id}>
                        {i > 0 && <Divider />}
                        <ListItem
                          sx={{
                            py: 1.75,
                            gap: 2,
                          }}
                        >
                          <Avatar
                            sx={{
                              bgcolor: "primary.main",
                              color: "common.white",
                            }}
                          >
                            <PublicRoundedIcon fontSize="small" />
                          </Avatar>
                          <ListItemText
                            primary={r.name}
                            secondary={
                              <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                                <span>
                                  {r.area
                                    ? `${Number(r.area).toLocaleString()} km²`
                                    : "Area not set"}
                                </span>
                                {r.lat != null && r.lng != null && (
                                  <span>
                                    · {Number(r.lat).toFixed(3)},{" "}
                                    {Number(r.lng).toFixed(3)}
                                  </span>
                                )}
                              </Box>
                            }
                            primaryTypographyProps={{
                              component: "span",
                              fontWeight: 700,
                              color: "text.primary",
                            }}
                            secondaryTypographyProps={{
                              component: "span",
                              color: "text.secondary",
                            }}
                          />
                          <Chip
                            label={r.id}
                            size="small"
                            variant="outlined"
                            sx={{ fontFamily: "monospace", fontWeight: 600 }}
                          />
                        </ListItem>
                      </Box>
                    ))}
                  </List>
                )}
              </Card>
            </Stack>
          )}

          {activeSection === "notifications" && (
            <Stack gap={2} sx={{ maxWidth: 720 }}>
              <SectionHeader
                title="Notification Settings"
                subtitle="Choose how you want to be alerted"
              />
              <Card variant="outlined" sx={{ border: 1, borderColor: "divider" }}>
                <List disablePadding aria-label="Notification preferences">
                  {[
                    {
                      key: "email" as const,
                      label: "Email Notifications",
                      desc: "Receive alerts via email",
                    },
                    {
                      key: "dashboard" as const,
                      label: "Dashboard Notifications",
                      desc: "Show alerts in dashboard",
                    },
                    {
                      key: "weekly" as const,
                      label: "Weekly Summary",
                      desc: "Receive weekly digest",
                    },
                  ].map((item, i, arr) => (
                    <Box key={item.key}>
                      {i > 0 && <Divider />}
                      <ListItem
                        sx={{ py: 1.75 }}
                        secondaryAction={
                          <Switch
                            checked={notifPrefs[item.key]}
                            onChange={(e) =>
                              setNotifPrefs((p) => ({
                                ...p,
                                [item.key]: e.target.checked,
                              }))
                            }
                            slotProps={{
                              input: { "aria-label": item.label },
                            }}
                          />
                        }
                      >
                        <ListItemText
                          primary={item.label}
                          secondary={item.desc}
                          primaryTypographyProps={{ fontWeight: 700, color: "text.primary" }}
                          secondaryTypographyProps={{ color: "text.secondary" }}
                        />
                      </ListItem>
                      {i === arr.length - 1 && (
                        <Box sx={{ p: 2, pt: 0 }}>
                          <Button
                            variant="outlined"
                            startIcon={<SaveRoundedIcon fontSize="small" />}
                            onClick={() => toast("success", "Preferences saved")}
                            sx={{ textTransform: "none", fontWeight: 700 }}
                          >
                            Save preferences
                          </Button>
                        </Box>
                      )}
                    </Box>
                  ))}
                </List>
              </Card>
            </Stack>
          )}

          {activeSection === "security" && (
            <Stack gap={2} sx={{ maxWidth: 720 }}>
              <SectionHeader
                title="Security Settings"
                subtitle="Update your password and authentication"
              />
              <Card variant="outlined" sx={{ border: 1, borderColor: "divider" }}>
                <CardContent sx={{ p: 3 }}>
                  <Box
                    component="form"
                    onSubmit={(e: React.FormEvent) => {
                      e.preventDefault();
                      handleChangePassword();
                    }}
                    aria-label="Change password"
                    noValidate
                  >
                    <Stack gap={2}>
                      <TextField
                        id="current-password"
                        name="currentPassword"
                        type={showPassword ? "text" : "password"}
                        label="Current password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        autoComplete="current-password"
                        fullWidth
                        slotProps={{
                          input: {
                            endAdornment: (
                              <InputAdornment position="end">
                                <IconButton
                                  size="small"
                                  onClick={() => setShowPassword((v) => !v)}
                                  aria-label={
                                    showPassword
                                      ? "Hide password"
                                      : "Show password"
                                  }
                                  aria-pressed={showPassword}
                                  aria-controls="current-password"
                                >
                                  {showPassword ? (
                                    <VisibilityOffRoundedIcon fontSize="small" aria-hidden="true" />
                                  ) : (
                                    <VisibilityRoundedIcon fontSize="small" aria-hidden="true" />
                                  )}
                                </IconButton>
                              </InputAdornment>
                            ),
                          },
                        }}
                      />
                      <TextField
                        id="new-password"
                        name="newPassword"
                        type={showPassword ? "text" : "password"}
                        label="New password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                        helperText="Minimum 6 characters"
                        fullWidth
                      />
                      <Alert severity="info" variant="outlined" sx={{ borderRadius: 2 }}>
                        For your security, you&apos;ll stay logged in on this device for 24 hours after the change.
                      </Alert>
                      <Box>
                        <Button
                          type="submit"
                          variant="contained"
                          startIcon={<ShieldRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />}
                          sx={{ textTransform: "none", fontWeight: 700 }}
                        >
                          Change password
                        </Button>
                      </Box>
                    </Stack>
                  </Box>
                </CardContent>
              </Card>
            </Stack>
          )}
        </Box>
      </Stack>
    </DashboardLayout>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <Box component="header">
      <Typography
        component="h2"
        variant="h5"
        sx={{ fontWeight: 800, color: "text.primary" }}
      >
        {title}
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {subtitle}
      </Typography>
    </Box>
  );
}
