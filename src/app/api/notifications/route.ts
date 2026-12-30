import { NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/env";
import { isVapidConfigured } from "@/lib/notifications/push-sender";
import { isEmailConfigured } from "@/lib/notifications/email-sender";

export async function GET() {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const [{ data: preferences }, { data: schedules }, { data: subscriptions }, { data: deliveries }] =
    await Promise.all([
      supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("notification_schedules")
        .select("*")
        .eq("user_id", user.id)
        .order("scheduled_time", { ascending: true }),
      supabase
        .from("push_subscriptions")
        .select("id, endpoint, device_label, is_active, last_seen_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("notification_deliveries")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

  return NextResponse.json({
    preferences,
    schedules: schedules ?? [],
    subscriptions: subscriptions ?? [],
    deliveries: deliveries ?? [],
    vapidPublicKey: getPublicEnv().vapidPublicKey,
    vapidConfigured: isVapidConfigured(),
    emailConfigured: isEmailConfigured(),
  });
}
