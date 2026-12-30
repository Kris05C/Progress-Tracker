import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { runNotificationSchedulerTick } from "@/lib/notifications/scheduler-service";
import { checkRateLimit } from "@/lib/rate-limit";

function verifySchedulerAuth(request: NextRequest): boolean {
  const { schedulerSecret } = getServerEnv();
  if (!schedulerSecret) return false;
  const authHeader = request.headers.get("authorization") ?? "";
  return authHeader === `Bearer ${schedulerSecret}`;
}

async function handleTick(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "scheduler";
  const rl = checkRateLimit(`scheduler:${ip}`, 120, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  if (!verifySchedulerAuth(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const summary = await runNotificationSchedulerTick(admin, new Date());
    return NextResponse.json({ ok: true, executedAt: new Date().toISOString(), summary });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Scheduler execution failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return handleTick(request);
}

export async function GET(request: NextRequest) {
  return handleTick(request);
}
