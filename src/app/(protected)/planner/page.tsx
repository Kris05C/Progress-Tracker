import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getLocalDateTimeParts } from "@/lib/notifications/timezone";
import { PlannerClient } from "@/components/planner/planner-client";

export default async function PlannerPage() {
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
  return <PlannerClient initialDate={today} />;
}
