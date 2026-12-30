"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  Send,
  ShieldAlert,
  CheckCircle2,
  Clock,
  RefreshCw,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  NotificationChannel,
  NotificationDelivery,
  NotificationPreferences,
  NotificationSchedule,
} from "@/types/database";

interface PushSubSummary {
  id: string;
  endpoint: string;
  device_label: string;
  is_active: boolean;
  last_seen_at: string;
}

const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Asia/Singapore",
];

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function NotificationsPage() {
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [schedules, setSchedules] = useState<NotificationSchedule[]>([]);
  const [subscriptions, setSubscriptions] = useState<PushSubSummary[]>([]);
  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([]);
  const [vapidPublicKey, setVapidPublicKey] = useState("");
  const [vapidConfigured, setVapidConfigured] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState(false);

  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    "default"
  );
  const [isSubscribedLocally, setIsSubscribedLocally] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const refreshBrowserPushState = useCallback(async () => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPermission("unsupported");
      setIsSubscribedLocally(false);
      return;
    }

    setPermission(Notification.permission);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setIsSubscribedLocally(Boolean(sub));
    } catch {
      setIsSubscribedLocally(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load notification settings");
      setPreferences(json.preferences);
      setSchedules(json.schedules ?? []);
      setSubscriptions(json.subscriptions ?? []);
      setDeliveries(json.deliveries ?? []);
      setVapidPublicKey(json.vapidPublicKey ?? "");
      setVapidConfigured(Boolean(json.vapidConfigured));
      setEmailConfigured(Boolean(json.emailConfigured));
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to load notification settings",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
    void refreshBrowserPushState();
  }, [loadSettings, refreshBrowserPushState]);

  async function handleSubscribePush() {
    setFeedback(null);
    if (permission === "unsupported") {
      setFeedback({
        type: "error",
        text: "This browser does not support Web Push API / Service Workers. In-app and email fallback remain available.",
      });
      return;
    }

    if (!vapidPublicKey || !vapidConfigured) {
      setFeedback({
        type: "error",
        text: "Server VAPID keys are not configured yet. Set NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.",
      });
      return;
    }

    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== "granted") {
        setFeedback({
          type: "error",
          text:
            perm === "denied"
              ? "Notification permission was denied. Enable notifications in your browser's site settings to subscribe."
              : "Notification permission prompt was dismissed without granting access.",
        });
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      const existingSub = await reg.pushManager.getSubscription();
      const sub =
        existingSub ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
        }));

      const jsonSub = sub.toJSON();
      if (!jsonSub.endpoint || !jsonSub.keys?.p256dh || !jsonSub.keys?.auth) {
        throw new Error("Browser returned an incomplete push subscription.");
      }

      const res = await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: jsonSub.endpoint,
          keys: {
            p256dh: jsonSub.keys.p256dh,
            auth: jsonSub.keys.auth,
          },
          deviceLabel: `${navigator.platform || "Web"} Browser`,
        }),
      });

      const resJson = await res.json();
      if (!res.ok) {
        throw new Error(resJson.error || "Failed to persist push subscription.");
      }

      setIsSubscribedLocally(true);
      setFeedback({
        type: "success",
        text: "Push subscription verified and saved to PostgreSQL for this device.",
      });
      await loadSettings();
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Push subscription failed",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUnsubscribePush() {
    setBusy(true);
    setFeedback(null);
    try {
      let endpoint: string | undefined;
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe();
        }
      }

      await fetch("/api/notifications/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });

      setIsSubscribedLocally(false);
      setFeedback({
        type: "info",
        text: "Unsubscribed this device from Web Push notifications.",
      });
      await loadSettings();
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unsubscribe failed",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePreferences(nextPrefs: NotificationPreferences) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pushEnabled: nextPrefs.push_enabled,
          emailEnabled: nextPrefs.email_enabled,
          inAppEnabled: nextPrefs.in_app_enabled,
          timezone: nextPrefs.timezone,
          emailOverride: nextPrefs.email_override ?? "",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save preferences");
      setPreferences(json.preferences);
      setFeedback({ type: "success", text: "Notification preferences saved." });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Preference update failed",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSchedule(sched: NotificationSchedule) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schedule: {
            id: sched.id,
            isEnabled: sched.is_enabled,
            scheduledTime: sched.scheduled_time.slice(0, 5),
            timezone: sched.timezone,
            channels: sched.channels,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update schedule");
      setSchedules((prev) =>
        prev.map((s) => (s.id === sched.id ? json.schedule : s))
      );
      setFeedback({ type: "success", text: `Updated schedule: ${sched.label}` });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Schedule update failed",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleTestNotification(kind: "planner" | "progress_audit") {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/notifications/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Test failed");

      const r = json.results;
      const summary = [
        `Push: ${r.push.delivered ? "Accepted by push service" : r.push.detail}`,
        `In-App: ${r.inApp.delivered ? "Delivered" : "Failed"}`,
        r.email.attempted
          ? `Email: ${r.email.delivered ? r.email.detail : r.email.detail}`
          : null,
      ]
        .filter(Boolean)
        .join(" | ");

      setFeedback({
        type: r.push.delivered || r.inApp.delivered ? "info" : "error",
        text: summary,
      });
      await loadSettings();
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Test delivery error",
      });
    } finally {
      setBusy(false);
    }
  }

  function toggleScheduleChannel(sched: NotificationSchedule, channel: NotificationChannel) {
    const exists = sched.channels.includes(channel);
    const next = exists
      ? sched.channels.filter((c) => c !== channel)
      : [...sched.channels, channel];
    if (next.length === 0) return;
    setSchedules((prev) =>
      prev.map((s) => (s.id === sched.id ? { ...s, channels: next } : s))
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Notification Engine &amp; Schedule Settings
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Server-side minute-level scheduling for your 10:25 PM IST Learning Planner
          and 10:00 AM IST Progress Auditor.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border p-3 text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : feedback.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400"
              : "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
          }`}
        >
          <Info className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Push Permission & Device Subscription Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Browser Push Notifications (Web Push + VAPID)</span>
            <Badge
              variant={
                permission === "granted" && isSubscribedLocally
                  ? "success"
                  : permission === "denied"
                  ? "danger"
                  : "warning"
              }
            >
              Permission: {permission}
            </Badge>
          </CardTitle>
          <CardDescription>
            Receive background reminders even when CareerPilot is closed. External push
            delivery can still be delayed by OS battery optimization, browser sleep, or
            network restrictions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {permission === "denied" && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-800 dark:text-red-300 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4" />
                Browser Notifications Blocked
              </div>
              <p>
                To re-enable notifications: click the lock/site-settings icon next to the
                browser URL bar → set <strong>Notifications</strong> to{" "}
                <strong>Allow</strong> → reload this page and click Subscribe.
              </p>
            </div>
          )}

          {!vapidConfigured && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              VAPID server keys are not configured yet. Run{" "}
              <code>npm run generate:vapid</code> and add{" "}
              <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code>,
              and <code>VAPID_SUBJECT</code> to <code>.env.local</code>.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {isSubscribedLocally ? (
              <Button variant="outline" onClick={handleUnsubscribePush} disabled={busy}>
                <BellOff className="h-4 w-4" />
                Unsubscribe This Device
              </Button>
            ) : (
              <Button onClick={handleSubscribePush} disabled={busy}>
                <Bell className="h-4 w-4" />
                Enable &amp; Subscribe Browser Push
              </Button>
            )}

            <Button
              variant="secondary"
              onClick={() => handleTestNotification("planner")}
              disabled={busy}
            >
              <Send className="h-4 w-4" />
              Test Planner Notification
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleTestNotification("progress_audit")}
              disabled={busy}
            >
              <Send className="h-4 w-4" />
              Test Morning Audit Notification
            </Button>
          </div>

          {subscriptions.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="text-xs font-semibold">Registered Devices</div>
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-2"
                >
                  <div className="truncate max-w-md">
                    <span className="font-medium">{sub.device_label}</span>
                    <span className="text-zinc-500 ml-2 truncate">
                      {sub.endpoint.slice(0, 52)}...
                    </span>
                  </div>
                  <Badge variant={sub.is_active ? "success" : "secondary"}>
                    {sub.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Channel Preferences & Timezone */}
      {preferences && (
        <Card>
          <CardHeader>
            <CardTitle>Channels &amp; Timezone Preferences</CardTitle>
            <CardDescription>
              In-app notifications act as an automatic fallback whenever Web Push is
              unavailable. Email fallback uses Resend (<code>EMAIL_API_KEY</code>).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Primary Timezone (IANA)</Label>
                <Select
                  value={preferences.timezone}
                  onChange={(e) =>
                    setPreferences({ ...preferences, timezone: e.target.value })
                  }
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>
                  Email Fallback Address{" "}
                  {!emailConfigured && "(EMAIL_API_KEY not set on server)"}
                </Label>
                <Input
                  type="email"
                  placeholder="Optional override email"
                  value={preferences.email_override ?? ""}
                  onChange={(e) =>
                    setPreferences({ ...preferences, email_override: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.push_enabled}
                  onChange={(e) =>
                    setPreferences({ ...preferences, push_enabled: e.target.checked })
                  }
                />
                Web Push Enabled
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.in_app_enabled}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      in_app_enabled: e.target.checked,
                    })
                  }
                />
                In-App Reminders Enabled
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.email_enabled}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      email_enabled: e.target.checked,
                    })
                  }
                />
                Email Fallback Enabled
              </label>
            </div>

            <Button
              onClick={() => handleSavePreferences(preferences)}
              disabled={busy}
            >
              Save Channel Preferences
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Individual Recurring Schedules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {schedules.map((sched) => (
          <Card key={sched.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{sched.label}</CardTitle>
                  <CardDescription className="mt-1">{sched.body}</CardDescription>
                </div>
                <Badge variant={sched.is_enabled ? "success" : "secondary"}>
                  {sched.is_enabled ? "Active" : "Disabled"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Reminder Time (24h)</Label>
                  <Input
                    type="time"
                    value={sched.scheduled_time.slice(0, 5)}
                    onChange={(e) =>
                      setSchedules((prev) =>
                        prev.map((s) =>
                          s.id === sched.id
                            ? { ...s, scheduled_time: `${e.target.value}:00` }
                            : s
                        )
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Timezone</Label>
                  <Select
                    value={sched.timezone}
                    onChange={(e) =>
                      setSchedules((prev) =>
                        prev.map((s) =>
                          s.id === sched.id ? { ...s, timezone: e.target.value } : s
                        )
                      )
                    }
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={sched.is_enabled}
                    onChange={(e) =>
                      setSchedules((prev) =>
                        prev.map((s) =>
                          s.id === sched.id ? { ...s, is_enabled: e.target.checked } : s
                        )
                      )
                    }
                  />
                  Enabled
                </label>

                {(["push", "in_app", "email"] as NotificationChannel[]).map((ch) => (
                  <label key={ch} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sched.channels.includes(ch)}
                      onChange={() => toggleScheduleChannel(sched, ch)}
                    />
                    {ch}
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Click target: {sched.target_url}</span>
                <Button size="sm" onClick={() => handleSaveSchedule(sched)} disabled={busy}>
                  Save Schedule
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Delivery Attempt & Outcome Log */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Notification Delivery History</CardTitle>
            <CardDescription>
              Auditable delivery attempts, provider HTTP status codes, retries, and
              deduplication keys.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => loadSettings()} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {deliveries.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">
              No notification deliveries logged yet. Send a test notification above or wait
              for your scheduled reminder.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-left text-zinc-500">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Channel</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Attempts</th>
                    <th className="py-2 pr-3">HTTP</th>
                    <th className="py-2">Detail / Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {deliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3 whitespace-nowrap font-mono">
                        {new Date(d.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant="outline">{d.channel}</Badge>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge
                          variant={
                            d.status === "sent" || d.status === "delivered"
                              ? "success"
                              : d.status === "retrying" || d.status === "pending"
                              ? "warning"
                              : d.status === "skipped"
                              ? "secondary"
                              : "danger"
                          }
                        >
                          {d.status === "sent" || d.status === "delivered" ? (
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                          ) : (
                            <Clock className="h-3 w-3 mr-1" />
                          )}
                          {d.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">{d.attempt_count}</td>
                      <td className="py-2.5 pr-3 font-mono">
                        {d.provider_status_code ?? "—"}
                      </td>
                      <td className="py-2.5 max-w-xs truncate text-zinc-600 dark:text-zinc-400">
                        {d.error_message || d.title}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
