"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Download, Save, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";

const TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Asia/Singapore",
];

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [targetRole, setTargetRole] = useState("");
  const [gradYear, setGradYear] = useState<string>("");
  const [dailyMinutes, setDailyMinutes] = useState(180);

  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((json) => {
        if (json.profile) {
          const p: Profile = json.profile;
          setProfile(p);
          setFullName(p.full_name);
          setTimezone(p.timezone);
          setTargetRole(p.target_role);
          setGradYear(p.target_graduation_year ? String(p.target_graduation_year) : "");
          setDailyMinutes(p.daily_study_target_minutes);
        }
      });
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          timezone,
          targetRole,
          targetGraduationYear: gradYear ? Number(gradYear) : null,
          dailyStudyTargetMinutes: Number(dailyMinutes) || 180,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Update failed");
      setProfile(json.profile);
      setMsg("Profile & timezone updated.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    if (newPassword.length < 8) {
      setErr("New password must be at least 8 characters.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setErr(error.message);
    } else {
      setNewPassword("");
      setMsg("Password updated successfully.");
    }
  }

  async function handleExportJson() {
    const res = await fetch("/api/profile?export=1");
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `careerpilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profile &amp; Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Manage your engineering goals, timezone, appearance, security, and data
          backups.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-400">
          {err}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Engineering Profile</CardTitle>
          <CardDescription>
            Account email: {profile?.email ?? "Loading..."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Local Timezone</Label>
                <Select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Target Role</Label>
                <Input
                  required
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Target Graduation Year</Label>
                <Input
                  type="number"
                  min={2024}
                  max={2035}
                  placeholder="2027"
                  value={gradYear}
                  onChange={(e) => setGradYear(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Daily Study Target (minutes)</Label>
                <Input
                  type="number"
                  min={15}
                  max={960}
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Appearance Theme</Label>
                <Select
                  value={theme ?? "dark"}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                  <option value="system">System</option>
                </Select>
              </div>
            </div>

            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security &amp; Backup</CardTitle>
          <CardDescription>
            Update your password or export all your PostgreSQL learning records as JSON.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleChangePassword} className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[220px] space-y-1.5">
              <Label>New Password (min 8 chars)</Label>
              <Input
                type="password"
                minLength={8}
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline">
              <KeyRound className="h-4 w-4" />
              Update Password
            </Button>
          </form>

          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium">Export Personal Data Backup</div>
              <div className="text-xs text-zinc-500">
                Download plans, tasks, progress audits, roadmap topics, and projects.
              </div>
            </div>
            <Button variant="outline" onClick={handleExportJson}>
              <Download className="h-4 w-4" />
              Export JSON
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
