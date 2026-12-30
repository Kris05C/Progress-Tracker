"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  CalendarCheck2,
  ClipboardCheck,
  Map,
  FolderGit2,
  BarChart3,
  FileSpreadsheet,
  Bell,
  Settings,
  Bot,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  Download,
  Flame,
  Compass,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { NotificationDelivery, Profile } from "@/types/database";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/planner", label: "Daily Planner", icon: CalendarCheck2 },
  { href: "/progress", label: "Daily Progress", icon: ClipboardCheck },
  { href: "/goals", label: "My Learning Goals", icon: Map },
  { href: "/projects", label: "Project Tracker", icon: FolderGit2 },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/reports", label: "Weekly Reports", icon: FileSpreadsheet },
  { href: "/notifications", label: "Notification Settings", icon: Bell },
  { href: "/settings", label: "Profile & Settings", icon: Settings },
  { href: "/mentor", label: "AI Career Mentor", icon: Bot },
];

export function AppShell({
  profile,
  unreadNotifications,
  children,
}: {
  profile: Profile;
  unreadNotifications: NotificationDelivery[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] =
    useState<NotificationDelivery[]>(unreadNotifications);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    setMounted(true);
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function handleInstallPwa() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === "accepted") {
      setInstallPrompt(null);
    }
  }

  async function handleOpenNotification(item: NotificationDelivery) {
    setNotifOpen(false);
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));
    await fetch("/api/notifications/deliveries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryId: item.id, action: "click" }),
    }).catch(() => undefined);
    router.push(item.target_url || "/dashboard");
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between px-4 py-5 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-xs">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight leading-none">
                CareerPilot
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                AI Career Accountability
              </div>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="p-3 space-y-0.5" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-zinc-900 text-zinc-50 dark:bg-zinc-800 dark:text-zinc-50 shadow-xs"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2">
        {installPrompt && (
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={handleInstallPwa}
          >
            <Download className="h-3.5 w-3.5" />
            Install CareerPilot App
          </Button>
        )}

        <div className="flex items-center justify-between rounded-lg border border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/50 px-3 py-2">
          <div className="min-w-0">
            <div className="text-xs font-medium truncate">{profile.full_name}</div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {profile.timezone}
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 shrink-0">
            <Flame className="h-3.5 w-3.5" />
            {profile.active_streak}d
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-zinc-600 dark:text-zinc-400"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-zinc-50 dark:bg-zinc-950">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-zinc-950 h-full border-r border-zinc-200 dark:border-zinc-800 overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm font-medium text-zinc-700 dark:text-zinc-300 truncate">
              {NAV_ITEMS.find(
                (i) =>
                  pathname === i.href ||
                  (i.href !== "/dashboard" && pathname.startsWith(i.href))
              )?.label ?? "CareerPilot"}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* In-App Notification Center */}
            <div className="relative">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="In-app notifications"
                className="relative"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                    {notifications.length}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-lg p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-100 dark:border-zinc-800">
                    <span className="text-xs font-semibold">
                      In-App Reminders ({notifications.length})
                    </span>
                    <Link
                      href="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Settings
                    </Link>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-4 text-center">
                      No unread reminders. Scheduled reminders appear here if push is
                      unavailable.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotification(n)}
                          className="w-full text-left rounded-lg border border-zinc-100 dark:border-zinc-800/80 p-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-semibold">{n.title}</div>
                          <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-3">
                            {n.body}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {mounted && (
              <Button
                variant="outline"
                size="icon"
                onClick={() =>
                  setTheme(resolvedTheme === "dark" ? "light" : "dark")
                }
                aria-label="Toggle theme"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
            )}
          </div>
        </header>

        {/* Unread In-App Accountability Banner */}
        {notifications.length > 0 && (
          <div className="border-b border-blue-500/20 bg-blue-500/10 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm text-blue-950 dark:text-blue-100">
              <span className="font-semibold">{notifications[0].title}: </span>
              {notifications[0].body}
            </div>
            <Button
              size="sm"
              variant="accent"
              onClick={() => handleOpenNotification(notifications[0])}
            >
              Open Now
            </Button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
