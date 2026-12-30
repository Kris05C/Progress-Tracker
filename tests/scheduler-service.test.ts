import { describe, expect, it, vi, beforeEach } from "vitest";
import { runNotificationSchedulerTick } from "@/lib/notifications/scheduler-service";
import type { SupabaseClient } from "@supabase/supabase-js";

const mockSendWebPush = vi.fn();

vi.mock("@/lib/notifications/push-sender", () => ({
  sendWebPush: (...args: unknown[]) => mockSendWebPush(...args),
  isVapidConfigured: () => true,
}));

vi.mock("@/lib/notifications/email-sender", () => ({
  sendFallbackEmail: vi.fn().mockResolvedValue({ ok: false, statusCode: null, providerId: null, errorMessage: "disabled" }),
  isEmailConfigured: () => false,
}));

interface MockDbState {
  schedules: Array<Record<string, unknown>>;
  preferences: Array<Record<string, unknown>>;
  subscriptions: Array<Record<string, unknown>>;
  profiles: Array<Record<string, unknown>>;
  deliveries: Array<Record<string, unknown>>;
}

function createMockSupabase(state: MockDbState): SupabaseClient {
  const api = {
    from(table: string) {
      const filters: Array<(row: Record<string, unknown>) => boolean> = [];
      let limitVal: number | null = null;
      let pendingInsert: Record<string, unknown> | null = null;
      let pendingUpdate: Record<string, unknown> | null = null;

      const getRows = () => {
        if (table === "notification_schedules") return state.schedules;
        if (table === "notification_preferences") return state.preferences;
        if (table === "push_subscriptions") return state.subscriptions;
        if (table === "profiles") return state.profiles;
        if (table === "notification_deliveries") return state.deliveries;
        return [];
      };

      const applyFilters = (rows: Array<Record<string, unknown>>) => {
        let out = rows.filter((r) => filters.every((fn) => fn(r)));
        if (limitVal !== null) out = out.slice(0, limitVal);
        return out;
      };

      const builder = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          filters.push((r) => r[col] === val);
          return builder;
        },
        in(col: string, vals: unknown[]) {
          filters.push((r) => vals.includes(r[col]));
          return builder;
        },
        lte(col: string, val: string) {
          filters.push((r) => String(r[col] ?? "") <= val);
          return builder;
        },
        limit(n: number) {
          limitVal = n;
          return builder;
        },
        insert(row: Record<string, unknown>) {
          pendingInsert = {
            id: `del-${state.deliveries.length + 1}`,
            max_attempts: 4,
            ...row,
          };
          // Enforce unique delivery_key constraint on notification_deliveries
          if (table === "notification_deliveries") {
            const exists = state.deliveries.some(
              (d) => d.delivery_key === pendingInsert?.delivery_key
            );
            if (exists) {
              pendingInsert = null;
              return {
                select: () => ({
                  maybeSingle: async () => ({
                    data: null,
                    error: { code: "23505", message: "duplicate key" },
                  }),
                }),
              };
            }
            state.deliveries.push(pendingInsert);
          }
          return {
            select: () => ({
              maybeSingle: async () => ({ data: pendingInsert, error: null }),
            }),
          };
        },
        update(patch: Record<string, unknown>) {
          pendingUpdate = patch;
          return builder;
        },
        then(resolve: (res: { data: unknown; error: null }) => void) {
          if (pendingUpdate) {
            const matched = applyFilters(getRows());
            for (const row of matched) {
              Object.assign(row, pendingUpdate);
            }
            resolve({ data: matched, error: null });
            return;
          }
          const matched = applyFilters(getRows());
          resolve({ data: matched, error: null });
        },
      };

      return builder;
    },
  };

  return api as unknown as SupabaseClient;
}

describe("Scheduler Service End-to-End (Deduplication, Retries, Stale Subscription Cleanup)", () => {
  beforeEach(() => {
    mockSendWebPush.mockReset();
  });

  it("sends due notifications once and prevents duplicates on subsequent ticks", async () => {
    mockSendWebPush.mockResolvedValue({
      ok: true,
      statusCode: 201,
      responseBody: "",
      errorMessage: null,
    });

    const state: MockDbState = {
      schedules: [
        {
          id: "sched-planner",
          user_id: "user-1",
          schedule_type: "daily_planner",
          label: "Daily Learning Planner",
          title: "CareerPilot – Daily Learning Planner",
          body: "Good evening!",
          target_url: "/planner",
          scheduled_time: "22:25:00",
          timezone: "Asia/Kolkata",
          is_enabled: true,
          channels: ["push", "in_app"],
        },
        {
          id: "sched-disabled",
          user_id: "user-1",
          schedule_type: "daily_progress_audit",
          label: "Disabled Audit",
          title: "Disabled",
          body: "Should not fire",
          target_url: "/progress",
          scheduled_time: "22:25:00",
          timezone: "Asia/Kolkata",
          is_enabled: false,
          channels: ["push", "in_app"],
        },
      ],
      preferences: [
        {
          user_id: "user-1",
          push_enabled: true,
          email_enabled: false,
          in_app_enabled: true,
          timezone: "Asia/Kolkata",
        },
      ],
      subscriptions: [
        {
          id: "sub-1",
          user_id: "user-1",
          endpoint: "https://fcm.example/sub-1",
          p256dh: "k1",
          auth: "a1",
          is_active: true,
        },
      ],
      profiles: [{ id: "user-1", email: "u1@example.com", timezone: "Asia/Kolkata" }],
      deliveries: [],
    };

    const db = createMockSupabase(state);
    const utcNow = new Date("2026-12-30T16:55:00.000Z"); // 22:25 IST

    const first = await runNotificationSchedulerTick(db, utcNow);
    expect(first.dueSchedules).toBe(1);
    expect(first.pushSent).toBe(1);
    expect(first.inAppRecorded).toBe(1);
    expect(mockSendWebPush).toHaveBeenCalledTimes(1);

    // Second tick 1 minute later on same day -> deduplicated!
    const second = await runNotificationSchedulerTick(
      db,
      new Date("2026-12-30T16:56:00.000Z")
    );
    expect(second.dueSchedules).toBe(1);
    expect(second.pushSent).toBe(0);
    expect(second.inAppRecorded).toBe(0);
    expect(mockSendWebPush).toHaveBeenCalledTimes(1);
  });

  it("retries transient 503 push failures and succeeds on retry", async () => {
    mockSendWebPush
      .mockResolvedValueOnce({
        ok: false,
        statusCode: 503,
        responseBody: "unavailable",
        errorMessage: "Service Unavailable",
      })
      .mockResolvedValueOnce({
        ok: true,
        statusCode: 201,
        responseBody: "",
        errorMessage: null,
      });

    const state: MockDbState = {
      schedules: [
        {
          id: "sched-audit",
          user_id: "user-1",
          schedule_type: "daily_progress_audit",
          label: "Morning Audit",
          title: "CareerPilot – Daily Progress Audit",
          body: "Good morning!",
          target_url: "/progress",
          scheduled_time: "10:00:00",
          timezone: "Asia/Kolkata",
          is_enabled: true,
          channels: ["push", "in_app"],
        },
      ],
      preferences: [
        {
          user_id: "user-1",
          push_enabled: true,
          email_enabled: false,
          in_app_enabled: true,
          timezone: "Asia/Kolkata",
        },
      ],
      subscriptions: [
        {
          id: "sub-1",
          user_id: "user-1",
          endpoint: "https://fcm.example/sub-1",
          p256dh: "k1",
          auth: "a1",
          is_active: true,
        },
      ],
      profiles: [{ id: "user-1", email: "u1@example.com", timezone: "Asia/Kolkata" }],
      deliveries: [],
    };

    const db = createMockSupabase(state);
    const t0 = new Date("2026-12-30T04:30:00.000Z"); // 10:00 IST

    const run1 = await runNotificationSchedulerTick(db, t0);
    expect(run1.failures).toBe(1);
    const pushDelivery = state.deliveries.find((d) => d.channel === "push");
    expect(pushDelivery?.status).toBe("retrying");
    expect(pushDelivery?.attempt_count).toBe(1);

    // 2 minutes later (past +1m backoff) -> retry succeeds
    const run2 = await runNotificationSchedulerTick(
      db,
      new Date("2026-12-30T04:32:00.000Z")
    );
    expect(run2.retriesProcessed).toBe(1);
    expect(run2.pushSent).toBe(1);
    expect(pushDelivery?.status).toBe("sent");
    expect(pushDelivery?.attempt_count).toBe(2);
  });

  it("deactivates subscription on HTTP 410 Gone", async () => {
    mockSendWebPush.mockResolvedValueOnce({
      ok: false,
      statusCode: 410,
      responseBody: "Gone",
      errorMessage: "Subscription expired",
    });

    const state: MockDbState = {
      schedules: [
        {
          id: "sched-1",
          user_id: "user-1",
          schedule_type: "daily_planner",
          label: "Planner",
          title: "Planner",
          body: "Plan",
          target_url: "/planner",
          scheduled_time: "22:25:00",
          timezone: "Asia/Kolkata",
          is_enabled: true,
          channels: ["push"],
        },
      ],
      preferences: [
        {
          user_id: "user-1",
          push_enabled: true,
          email_enabled: false,
          in_app_enabled: false,
          timezone: "Asia/Kolkata",
        },
      ],
      subscriptions: [
        {
          id: "sub-stale",
          user_id: "user-1",
          endpoint: "https://fcm.example/stale",
          p256dh: "k1",
          auth: "a1",
          is_active: true,
        },
      ],
      profiles: [{ id: "user-1", email: "u1@example.com", timezone: "Asia/Kolkata" }],
      deliveries: [],
    };

    const db = createMockSupabase(state);
    await runNotificationSchedulerTick(db, new Date("2026-12-30T16:55:00.000Z"));
    expect(state.subscriptions[0].is_active).toBe(false);
    expect(state.deliveries[0].status).toBe("permanently_failed");
  });
});
