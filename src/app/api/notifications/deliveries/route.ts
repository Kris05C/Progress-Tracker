import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const deliveryId = typeof body?.deliveryId === "string" ? body.deliveryId : "";
  const action = body?.action === "click" ? "click" : "read";

  if (!deliveryId) {
    return NextResponse.json({ error: "deliveryId required" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const updates =
    action === "click" ? { clicked_at: now, read_at: now } : { read_at: now };

  const { error } = await supabase
    .from("notification_deliveries")
    .update(updates)
    .eq("id", deliveryId)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
