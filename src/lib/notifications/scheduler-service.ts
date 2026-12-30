import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDeliveryKey } from "./deduplication";
import { evaluateDeliveryFailure } from "./retry";
import { resolveNotificationPayload } from "./templates";
import { isScheduleDue } from "./timezone";
import { sendWebPush } from "./push-sender";
import { sendFallbackEmail, isEmailConfigured } from "./email-sender";
import type {
  NotificationChannel,
  NotificationPreferences,
  NotificationSchedule,
  PushSubscriptionRecord,
} from "@/types/database";

export interface SchedulerTickSummary {
  evaluatedSchedules: number;
  dueSchedules: number;
  deliveriesCreated: number;
  pushSent: number;
  inAppRecorded: number;
  emailSent: number;
  retriesProcessed: number;
  failures: number;
}

export async function runNotificationSchedulerTick(
  admin: SupabaseClient,
  utcNow: Date = new Date()
): Promise<SchedulerTickSummary> {
  const summary: SchedulerTickSummary = {
    evaluatedSchedules: 0,
    dueSchedules: 0,
    deliveriesCreated: 0,
    pushSent: 0,
    inAppRecorded: 0,
    emailSent: 0,
    retriesProcessed: 0,
    failures: 0,
  };

  // 1. Fetch all active notification schedules
  const { data: schedules, error: schedErr } = await admin
    .from("notification_schedules")
    .select("*")
    .eq("is_enabled", true);

  if (schedErr) {
    throw new Error(`Failed to load schedules: ${schedErr.message}`);
  }

  const activeSchedules = (schedules ?? []) as NotificationSchedule[];
  summary.evaluatedSchedules = activeSchedules.length;

  if (activeSchedules.length > 0) {
    const userIds = Array.from(new Set(activeSchedules.map((s) => s.user_id)));

    const [{ data: prefsRows }, { data: subsRows }, { data: profileRows }] =
      await Promise.all([
        admin
          .from("notification_preferences")
          .select("*")
          .in("user_id", userIds),
        admin
          .from("push_subscriptions")
          .select("*")
          .in("user_id", userIds)
          .eq("is_active", true),
        admin
          .from("profiles")
          .select("id, email, timezone")
          .in("id", userIds),
      ]);

    const prefsByUser = new Map<string, NotificationPreferences>();
    for (const p of (prefsRows ?? []) as NotificationPreferences[]) {
      prefsByUser.set(p.user_id, p);
    }

    const subsByUser = new Map<string, PushSubscriptionRecord[]>();
    for (const s of (subsRows ?? []) as PushSubscriptionRecord[]) {
      const list = subsByUser.get(s.user_id) ?? [];
      list.push(s);
      subsByUser.set(s.user_id, list);
    }

    const profileByUser = new Map<
      string,
      { id: string; email: string; timezone: string }
    >();
    for (const pr of (profileRows ?? []) as {
      id: string;
      email: string;
      timezone: string;
    }[]) {
      profileByUser.set(pr.id, pr);
    }

    for (const schedule of activeSchedules) {
      const prefs = prefsByUser.get(schedule.user_id);
      const profile = profileByUser.get(schedule.user_id);
      const effectiveTimezone =
        schedule.timezone || prefs?.timezone || profile?.timezone || "Asia/Kolkata";

      const dueCheck = isScheduleDue(
        utcNow,
        schedule.scheduled_time,
        effectiveTimezone,
        10
      );

      if (!dueCheck.due) continue;
      summary.dueSchedules += 1;

      const payload = resolveNotificationPayload(
        schedule.schedule_type,
        schedule.title,
        schedule.body,
        schedule.target_url,
        dueCheck.localDate
      );

      const channels = new Set<NotificationChannel>(schedule.channels ?? ["push", "in_app"]);

      // Always create in-app record if in_app enabled or as a reliable fallback
      const allowInApp = prefs ? prefs.in_app_enabled : true;
      const allowPush = (prefs ? prefs.push_enabled : true) && channels.has("push");
      const allowEmail = (prefs ? prefs.email_enabled : false) && channels.has("email");

      // Channel A: Web Push
      let pushAttemptedOrDelivered = false;
      if (allowPush) {
        const userSubs = subsByUser.get(schedule.user_id) ?? [];
        const pushKey = buildDeliveryKey(
          schedule.user_id,
          schedule.id,
          dueCheck.localDate,
          "push"
        );

        const { data: insertedPush, error: insertErr } = await admin
          .from("notification_deliveries")
          .insert({
            user_id: schedule.user_id,
            schedule_id: schedule.id,
            scheduled_local_date: dueCheck.localDate,
            delivery_key: pushKey,
            channel: "push",
            title: payload.title,
            body: payload.body,
            target_url: payload.targetUrl,
            status: userSubs.length === 0 ? "skipped" : "pending",
            attempt_count: userSubs.length === 0 ? 0 : 1,
            error_message:
              userSubs.length === 0 ? "No active push subscriptions" : null,
          })
          .select("*")
          .maybeSingle();

        // Unique violation (23505) means already processed for today -> deduplicated!
        if (!insertErr && insertedPush) {
          summary.deliveriesCreated += 1;

          if (userSubs.length > 0) {
            pushAttemptedOrDelivered = await deliverPushToSubscriptions(
              admin,
              insertedPush.id,
              userSubs,
              {
                title: payload.title,
                body: payload.body,
                url: payload.targetUrl,
              },
              1,
              insertedPush.max_attempts,
              utcNow
            );
            if (pushAttemptedOrDelivered) summary.pushSent += 1;
            else summary.failures += 1;
          }
        }
      }

      // Channel B: In-App Notification (always if enabled, or fallback if push unavailable/failed)
      if (allowInApp || !pushAttemptedOrDelivered) {
        const inAppKey = buildDeliveryKey(
          schedule.user_id,
          schedule.id,
          dueCheck.localDate,
          "in_app"
        );
        const { data: inAppRow, error: inAppErr } = await admin
          .from("notification_deliveries")
          .insert({
            user_id: schedule.user_id,
            schedule_id: schedule.id,
            scheduled_local_date: dueCheck.localDate,
            delivery_key: inAppKey,
            channel: "in_app",
            title: payload.title,
            body: payload.body,
            target_url: payload.targetUrl,
            status: "delivered",
            attempt_count: 1,
            sent_at: utcNow.toISOString(),
          })
          .select("id")
          .maybeSingle();

        if (!inAppErr && inAppRow) {
          summary.inAppRecorded += 1;
        }
      }

      // Channel C: Optional Email Fallback (when enabled or when push unavailable and email configured)
      const recipientEmail = prefs?.email_override || profile?.email;
      if (allowEmail && recipientEmail && isEmailConfigured()) {
        const emailKey = buildDeliveryKey(
          schedule.user_id,
          schedule.id,
          dueCheck.localDate,
          "email"
        );
        const { data: emailRow, error: emailInsertErr } = await admin
          .from("notification_deliveries")
          .insert({
            user_id: schedule.user_id,
            schedule_id: schedule.id,
            scheduled_local_date: dueCheck.localDate,
            delivery_key: emailKey,
            channel: "email",
            title: payload.title,
            body: payload.body,
            target_url: payload.targetUrl,
            status: "pending",
            attempt_count: 1,
          })
          .select("id")
          .maybeSingle();

        if (!emailInsertErr && emailRow) {
          summary.deliveriesCreated += 1;
          const emailRes = await sendFallbackEmail({
            to: recipientEmail,
            subject: payload.title,
            text: payload.body,
            actionUrl: payload.targetUrl,
          });
          await admin
            .from("notification_deliveries")
            .update({
              status: emailRes.ok ? "sent" : "failed",
              provider_status_code: emailRes.statusCode,
              provider_response: emailRes.providerId
                ? { id: emailRes.providerId }
                : null,
              error_message: emailRes.errorMessage,
              sent_at: emailRes.ok ? utcNow.toISOString() : null,
            })
            .eq("id", emailRow.id);

          if (emailRes.ok) summary.emailSent += 1;
          else summary.failures += 1;
        }
      }
    }
  }

  // 2. Process due retries with controlled backoff
  const { data: retryRows } = await admin
    .from("notification_deliveries")
    .select("*")
    .eq("status", "retrying")
    .eq("channel", "push")
    .lte("next_retry_at", utcNow.toISOString())
    .limit(50);

  for (const row of retryRows ?? []) {
    summary.retriesProcessed += 1;
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", row.user_id)
      .eq("is_active", true);

    const activeSubs = (subs ?? []) as PushSubscriptionRecord[];
    const nextAttempt = (row.attempt_count ?? 1) + 1;

    if (activeSubs.length === 0) {
      await admin
        .from("notification_deliveries")
        .update({
          status: "permanently_failed",
          attempt_count: nextAttempt,
          next_retry_at: null,
          error_message: "No active push subscriptions available for retry",
        })
        .eq("id", row.id);
      summary.failures += 1;
      continue;
    }

    const ok = await deliverPushToSubscriptions(
      admin,
      row.id,
      activeSubs,
      {
        title: row.title,
        body: row.body,
        url: row.target_url,
      },
      nextAttempt,
      row.max_attempts ?? 4,
      utcNow
    );

    if (ok) summary.pushSent += 1;
    else summary.failures += 1;
  }

  return summary;
}

async function deliverPushToSubscriptions(
  admin: SupabaseClient,
  deliveryId: string,
  subscriptions: PushSubscriptionRecord[],
  payload: { title: string; body: string; url: string },
  attemptCount: number,
  maxAttempts: number,
  utcNow: Date
): Promise<boolean> {
  let anySuccess = false;
  let lastStatusCode: number | null = null;
  let lastError: string | null = null;
  const results: { endpoint: string; ok: boolean; statusCode: number | null }[] = [];

  for (const sub of subscriptions) {
    const res = await sendWebPush(sub, {
      title: payload.title,
      body: payload.body,
      url: payload.url,
      deliveryId,
      tag: deliveryId,
    });

    results.push({
      endpoint: sub.endpoint.slice(0, 80),
      ok: res.ok,
      statusCode: res.statusCode,
    });

    lastStatusCode = res.statusCode;
    if (res.ok) {
      anySuccess = true;
      await admin
        .from("push_subscriptions")
        .update({ last_seen_at: utcNow.toISOString() })
        .eq("id", sub.id);
    } else {
      lastError = res.errorMessage;
      const decision = evaluateDeliveryFailure(
        res.statusCode,
        attemptCount,
        maxAttempts,
        utcNow
      );
      if (decision.deactivateSubscription) {
        await admin
          .from("push_subscriptions")
          .update({ is_active: false })
          .eq("id", sub.id);
      }
    }
  }

  if (anySuccess) {
    await admin
      .from("notification_deliveries")
      .update({
        status: "sent",
        attempt_count: attemptCount,
        next_retry_at: null,
        provider_status_code: lastStatusCode ?? 201,
        provider_response: { results },
        error_message: null,
        sent_at: utcNow.toISOString(),
      })
      .eq("id", deliveryId);
    return true;
  }

  const decision = evaluateDeliveryFailure(
    lastStatusCode,
    attemptCount,
    maxAttempts,
    utcNow
  );

  await admin
    .from("notification_deliveries")
    .update({
      status: decision.nextStatus,
      attempt_count: attemptCount,
      next_retry_at: decision.nextRetryAt,
      provider_status_code: lastStatusCode,
      provider_response: { results },
      error_message: lastError ?? "Push delivery failed",
    })
    .eq("id", deliveryId);

  return false;
}
