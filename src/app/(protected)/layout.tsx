import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureUserWorkspace } from "@/lib/supabase/bootstrap";
import { isSupabaseConfigured } from "@/lib/env";
import { AppShell } from "@/components/layout/app-shell";
import type { NotificationDelivery, Profile } from "@/types/database";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/login?setup=missing");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  await ensureUserWorkspace(supabase, user);

  const [{ data: profile }, { data: unread }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("notification_deliveries")
      .select("*")
      .eq("user_id", user.id)
      .eq("channel", "in_app")
      .is("read_at", null)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const safeProfile: Profile = (profile as Profile) ?? {
    id: user.id,
    email: user.email ?? "",
    full_name: "Engineer",
    timezone: "Asia/Kolkata",
    target_role: "AI Engineer & 3rd-Year PPO Candidate",
    target_graduation_year: null,
    daily_study_target_minutes: 180,
    active_streak: 0,
    longest_streak: 0,
    last_completed_audit_date: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <AppShell
      profile={safeProfile}
      unreadNotifications={(unread ?? []) as NotificationDelivery[]}
    >
      {children}
    </AppShell>
  );
}
