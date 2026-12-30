import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import {
  getLocalDateTimeParts,
  shiftCalendarDate,
} from "@/lib/notifications/timezone";
import { ProgressClient } from "@/components/progress/progress-client";

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; audit?: string }>;
}) {
  const params = await searchParams;
  let tz = "Asia/Kolkata";
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("timezone")
        .eq("id", user.id)
        .single();
      if (profile?.timezone) tz = profile.timezone;
    }
  }

  const today = getLocalDateTimeParts(new Date(), tz).localDate;
  const yesterday = shiftCalendarDate(today, -1);

  const initialDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : yesterday;

  return <ProgressClient initialDate={initialDate} />;
}
