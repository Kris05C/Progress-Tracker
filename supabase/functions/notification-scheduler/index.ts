// Supabase Edge Function: notification-scheduler
// Deploy with: supabase functions deploy notification-scheduler
// Invoke every minute via pg_cron or Supabase Cron to trigger CareerPilot's scheduler tick.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const appBaseUrl = Deno.env.get("APP_BASE_URL");
  const schedulerSecret = Deno.env.get("SCHEDULER_SECRET");

  if (!appBaseUrl || !schedulerSecret) {
    return new Response(
      JSON.stringify({ error: "APP_BASE_URL or SCHEDULER_SECRET missing" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const res = await fetch(`${appBaseUrl.replace(/\/$/, "")}/api/scheduler/tick`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${schedulerSecret}`,
    },
    body: JSON.stringify({
      source: "supabase-edge-function",
      triggeredAt: new Date().toISOString(),
    }),
  });

  const payload = await res.text();
  return new Response(payload, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
});
