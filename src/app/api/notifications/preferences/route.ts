import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import {
  notificationPreferencesSchema,
  updateScheduleSchema,
} from "@/lib/validation/schemas";

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);

  if (body?.schedule) {
    const parsedSched = updateScheduleSchema.safeParse(body.schedule);
    if (!parsedSched.success) {
      return NextResponse.json(
        { error: parsedSched.error.issues[0]?.message ?? "Invalid schedule" },
        { status: 400 }
      );
    }

    const s = parsedSched.data;
    const normalizedTime = s.scheduledTime.length === 5 ? `${s.scheduledTime}:00` : s.scheduledTime;

    const { data: schedule, error } = await supabase
      .from("notification_schedules")
      .update({
        is_enabled: s.isEnabled,
        scheduled_time: normalizedTime,
        timezone: s.timezone,
        channels: s.channels,
      })
      .eq("id", s.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !schedule) {
      return NextResponse.json(
        { error: error?.message ?? "Schedule update failed" },
        { status: 400 }
      );
    }

    return NextResponse.json({ schedule });
  }

  const parsedPrefs = notificationPreferencesSchema.safeParse(body);
  if (!parsedPrefs.success) {
    return NextResponse.json(
      { error: parsedPrefs.error.issues[0]?.message ?? "Invalid preferences" },
      { status: 400 }
    );
  }

  const p = parsedPrefs.data;
  const { data: preferences, error } = await supabase
    .from("notification_preferences")
    .upsert(
      {
        user_id: user.id,
        push_enabled: p.pushEnabled,
        email_enabled: p.emailEnabled,
        in_app_enabled: p.inAppEnabled,
        timezone: p.timezone,
        email_override: p.emailOverride || null,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ preferences });
}
