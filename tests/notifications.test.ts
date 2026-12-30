import { describe, expect, it } from "vitest";
import { buildDeliveryKey } from "@/lib/notifications/deduplication";
import { evaluateDeliveryFailure } from "@/lib/notifications/retry";
import {
  PLANNER_NOTIFICATION_BODY,
  PROGRESS_AUDIT_NOTIFICATION_BODY,
  resolveNotificationPayload,
} from "@/lib/notifications/templates";

describe("Notification Deduplication, Retries & Templates", () => {
  it("generates deterministic unique delivery keys per user, schedule, date, and channel", () => {
    const key1 = buildDeliveryKey("user-1", "sched-a", "2026-12-30", "push");
    const key2 = buildDeliveryKey("user-1", "sched-a", "2026-12-30", "push");
    const key3 = buildDeliveryKey("user-1", "sched-a", "2026-12-31", "push");
    const key4 = buildDeliveryKey("user-1", "sched-a", "2026-12-30", "in_app");

    expect(key1).toBe("user-1:sched-a:2026-12-30:push");
    expect(key1).toBe(key2);
    expect(key1).not.toBe(key3);
    expect(key1).not.toBe(key4);
  });

  it("marks 404/410 push errors as permanent and deactivates stale subscriptions", () => {
    const gone = evaluateDeliveryFailure(410, 1, 4);
    expect(gone.shouldRetry).toBe(false);
    expect(gone.permanentFailure).toBe(true);
    expect(gone.deactivateSubscription).toBe(true);
    expect(gone.nextStatus).toBe("permanently_failed");

    const notFound = evaluateDeliveryFailure(404, 1, 4);
    expect(notFound.deactivateSubscription).toBe(true);
  });

  it("schedules controlled exponential backoff on transient 5xx or 429 failures", () => {
    const now = new Date("2026-12-30T10:00:00.000Z");
    const firstRetry = evaluateDeliveryFailure(503, 1, 4, now);
    expect(firstRetry.shouldRetry).toBe(true);
    expect(firstRetry.nextStatus).toBe("retrying");
    expect(firstRetry.nextRetryAt).toBe("2026-12-30T10:01:00.000Z"); // +1m

    const secondRetry = evaluateDeliveryFailure(429, 2, 4, now);
    expect(secondRetry.shouldRetry).toBe(true);
    expect(secondRetry.nextRetryAt).toBe("2026-12-30T10:05:00.000Z"); // +5m

    const exhausted = evaluateDeliveryFailure(503, 4, 4, now);
    expect(exhausted.shouldRetry).toBe(false);
    expect(exhausted.nextStatus).toBe("permanently_failed");
  });

  it("resolves exact copy and deep-link URLs for Planner and Morning Audit notifications", () => {
    const planner = resolveNotificationPayload(
      "daily_planner",
      "",
      "",
      "/planner",
      "2026-12-30"
    );
    expect(planner.body).toBe(PLANNER_NOTIFICATION_BODY);
    expect(planner.targetUrl).toBe("/planner");

    const audit = resolveNotificationPayload(
      "daily_progress_audit",
      "",
      "",
      "/progress",
      "2026-12-30"
    );
    expect(audit.body).toBe(PROGRESS_AUDIT_NOTIFICATION_BODY);
    expect(audit.targetUrl).toBe("/progress?date=2026-12-29");
  });
});
