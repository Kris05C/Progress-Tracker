import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { isVapidConfigured } from "@/lib/notifications/push-sender";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "careerpilot",
    timestamp: new Date().toISOString(),
    supabaseConfigured: isSupabaseConfigured(),
    vapidConfigured: isVapidConfigured(),
  });
}
