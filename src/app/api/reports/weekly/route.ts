import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import {
  getLocalDateTimeParts,
  shiftCalendarDate,
} from "@/lib/notifications/timezone";
import { computeWeeklyReport } from "@/lib/analytics/weekly-report";
import { dateStringSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { data: reports, error } = await supabase
    .from("weekly_reports")
    .select("*")
    .eq("user_id", user.id)
    .order("week_start_date", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ reports: reports ?? [] });
}

export async function POST(request: NextRequest) {
  const { supabase, user, profile } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const tz = profile?.timezone ?? "Asia/Kolkata";
  const today = getLocalDateTimeParts(new Date(), tz).localDate;
  const body = await request.json().catch(() => ({}));

  // Default to last 7-day window ending today
  const defaultStart = shiftCalendarDate(today, -6);
  const rawStart =
    typeof body?.weekStartDate === "string" ? body.weekStartDate : defaultStart;

  const parsedStart = dateStringSchema.safeParse(rawStart);
  if (!parsedStart.success) {
    return NextResponse.json({ error: "Invalid weekStartDate" }, { status: 400 });
  }

  const weekStartDate = parsedStart.data;
  const weekEndDate = shiftCalendarDate(weekStartDate, 6);

  const [{ data: tasks }, { data: reports }] = await Promise.all([
    supabase
      .from("daily_tasks")
      .select("*")
      .eq("user_id", user.id)
      .gte("task_date", weekStartDate)
      .lte("task_date", weekEndDate),
    supabase
      .from("progress_reports")
      .select("*")
      .eq("user_id", user.id)
      .gte("report_date", weekStartDate)
      .lte("report_date", weekEndDate),
  ]);

  const computed = computeWeeklyReport({
    weekStartDate,
    weekEndDate,
    tasks: tasks ?? [],
    reports: reports ?? [],
  });

  const { data: saved, error } = await supabase
    .from("weekly_reports")
    .upsert(
      {
        user_id: user.id,
        week_start_date: computed.weekStartDate,
        week_end_date: computed.weekEndDate,
        total_planned: computed.totalPlanned,
        total_completed: computed.totalCompleted,
        partial_completed: computed.partialCompleted,
        missed_tasks: computed.missedTasks,
        completion_percentage: computed.completionPercentage,
        strongest_area: computed.strongestArea,
        weakest_area: computed.weakestArea,
        recurring_problems: computed.recurringProblems,
        recommended_improvements: computed.recommendedImprovements,
        report_data: computed.reportData,
      },
      { onConflict: "user_id,week_start_date" }
    )
    .select("*")
    .single();

  if (error || !saved) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to generate weekly report" },
      { status: 500 }
    );
  }

  return NextResponse.json({ report: saved });
}
