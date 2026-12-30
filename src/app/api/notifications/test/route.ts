import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendWebPush, isVapidConfigured } from "@/lib/notifications/push-sender";
import { sendFallbackEmail, isEmailConfigured } from "@/lib/notifications/email-sender";
import { getLocalDateTimeParts, shiftCalendarDate } from "@/lib/notifications/timezone";
import {
  PLANNER_NOTIFICATION_BODY,
  PROGRESS_AUDIT_NOTIFICATION_BODY,
} from "@/lib/notifications/templates";

export async function POST(request: NextRequest) {
  const { supabase, user, profile } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const rl = checkRateLimit(`test-notif:${user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for test notifications" },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const kind = body?.kind === "progress_audit" ? "progress_audit" : "planner";

  const tz = profile?.timezone ?? "Asia/Kolkata";
  const today = getLocalDateTimeParts(new Date(), tz).localDate;
  const yesterday = shiftCalendarDate(today, -1);

  const title =
    kind === "progress_audit"
      ? "CareerPilot – Test Progress Audit"
      : "CareerPilot – Test Learning Planner";
  const messageBody =
    kind === "progress_audit"
      ? PROGRESS_AUDIT_NOTIFICATION_BODY
      : PLANNER_NOTIFICATION_BODY;
  const targetUrl =
    kind === "progress_audit" ? `/progress?date=${yesterday}` : "/planner";

  const [{ data: subs }, { data: prefs }] = await Promise.all([
    supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true),
    supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const activeSubs = subs ?? [];
  const results: {
    push: { attempted: boolean; delivered: boolean; detail: string };
    inApp: { delivered: boolean };
    email: { attempted: boolean; delivered: boolean; detail: string };
  } = {
    push: {
      attempted: false,
      delivered: false,
      detail: !isVapidConfigured()
        ? "VAPID keys are not configured on the server"
        : activeSubs.length === 0
        ? "No active browser push subscriptions found"
        : "",
    },
    inApp: { delivered: false },
    email: {
      attempted: false,
      delivered: false,
      detail: "Email fallback disabled or EMAIL_API_KEY missing",
    },
  };

  // Always log in-app notification so user can verify in-app delivery
  const inAppKey = `test:${user.id}:${Date.now()}:in_app`;
  const { error: inAppErr } = await supabase
    .from("notification_deliveries")
    .insert({
      user_id: user.id,
      scheduled_local_date: today,
      delivery_key: inAppKey,
      channel: "in_app",
      title,
      body: messageBody,
      target_url: targetUrl,
      status: "delivered",
      attempt_count: 1,
      sent_at: new Date().toISOString(),
    });
  results.inApp.delivered = !inAppErr;

  // Attempt real Web Push if configured and subscribed
  if (isVapidConfigured() && activeSubs.length > 0) {
    results.push.attempted = true;
    let pushDelivered = false;
    let lastStatus: number | null = null;
    let lastError: string | null = null;

    for (const sub of activeSubs) {
      const pushRes = await sendWebPush(sub, {
        title,
        body: messageBody,
        url: targetUrl,
        tag: `test-${kind}`,
      });
      lastStatus = pushRes.statusCode;
      if (pushRes.ok) {
        pushDelivered = true;
      } else {
        lastError = pushRes.errorMessage;
        if (pushRes.statusCode === 404 || pushRes.statusCode === 410) {
          await supabase
            .from("push_subscriptions")
            .update({ is_active: false })
            .eq("id", sub.id);
        }
      }
    }

    results.push.delivered = pushDelivered;
    results.push.detail = pushDelivered
      ? `Push service accepted payload (HTTP ${lastStatus ?? 201})`
      : lastError ?? "Push service rejected payload";

    await supabase.from("notification_deliveries").insert({
      user_id: user.id,
      scheduled_local_date: today,
      delivery_key: `test:${user.id}:${Date.now()}:push`,
      channel: "push",
      title,
      body: messageBody,
      target_url: targetUrl,
      status: pushDelivered ? "sent" : "failed",
      attempt_count: 1,
      provider_status_code: lastStatus,
      error_message: pushDelivered ? null : results.push.detail,
      sent_at: pushDelivered ? new Date().toISOString() : null,
    });
  }

  // Optional Email test if enabled and configured
  const recipient = prefs?.email_override || profile?.email || user.email;
  if (prefs?.email_enabled && isEmailConfigured() && recipient) {
    results.email.attempted = true;
    const emailRes = await sendFallbackEmail({
      to: recipient,
      subject: title,
      text: messageBody,
      actionUrl: targetUrl,
    });
    results.email.delivered = emailRes.ok;
    results.email.detail = emailRes.ok
      ? `Email queued (ID: ${emailRes.providerId ?? "ok"})`
      : emailRes.errorMessage ?? "Email delivery failed";
  }

  return NextResponse.json({ results });
}
