import { NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import {
  getLocalDateTimeParts,
  shiftCalendarDate,
} from "@/lib/notifications/timezone";
import { LEARNING_CATEGORIES } from "@/types/database";

export async function GET() {
  const { supabase, user, profile } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const tz = profile?.timezone ?? "Asia/Kolkata";
  const today = getLocalDateTimeParts(new Date(), tz).localDate;
  const start30 = shiftCalendarDate(today, -29);

  const [
    { data: reports },
    { data: tasks },
    { data: milestones },
    { data: topics },
  ] = await Promise.all([
    supabase
      .from("progress_reports")
      .select("*")
      .eq("user_id", user.id)
      .gte("report_date", start30)
      .order("report_date", { ascending: true }),
    supabase
      .from("daily_tasks")
      .select("*")
      .eq("user_id", user.id)
      .gte("task_date", start30)
      .order("task_date", { ascending: true }),
    supabase
      .from("project_milestones")
      .select("id, is_completed, completed_at")
      .eq("user_id", user.id),
    supabase
      .from("learning_topics")
      .select("track_name, status")
      .eq("user_id", user.id),
  ]);

  const reportByDate = new Map(
    (reports ?? []).map((r) => [r.report_date as string, r])
  );

  // Daily series for the last 14 days & 30 days
  const dailySeries = [];
  for (let i = 29; i >= 0; i--) {
    const d = shiftCalendarDate(today, -i);
    const rep = reportByDate.get(d);
    const dayTasks = (tasks ?? []).filter((t) => t.task_date === d);
    dailySeries.push({
      date: d,
      label: d.slice(5),
      completionPercentage: rep ? Number(rep.completion_percentage) : 0,
      partialPercentage: rep ? Number(rep.partial_percentage) : 0,
      studyHours: rep ? Number(((rep.study_minutes || 0) / 60).toFixed(2)) : 0,
      dsaSolved: rep ? rep.dsa_problems_solved_count || 0 : 0,
      pythonPrograms: rep ? rep.python_programs_count || 0 : 0,
      plannedTasks: dayTasks.length,
      completedTasks: dayTasks.filter((t) => t.status === "completed").length,
    });
  }

  // Weekly series (4 rolling 7-day buckets)
  const weeklySeries = [];
  for (let w = 3; w >= 0; w--) {
    const endIdx = 29 - w * 7;
    const startIdx = Math.max(0, endIdx - 6);
    const slice = dailySeries.slice(startIdx, endIdx + 1);
    const planned = slice.reduce((a, b) => a + b.plannedTasks, 0);
    const completed = slice.reduce((a, b) => a + b.completedTasks, 0);
    const hours = Number(slice.reduce((a, b) => a + b.studyHours, 0).toFixed(1));
    weeklySeries.push({
      week: `${slice[0]?.label ?? ""} - ${slice[slice.length - 1]?.label ?? ""}`,
      completionRate: planned > 0 ? Number(((completed / planned) * 100).toFixed(1)) : 0,
      planned,
      completed,
      hours,
    });
  }

  // Category-wise progress
  const categoryProgress = LEARNING_CATEGORIES.map((cat) => {
    const catTasks = (tasks ?? []).filter((t) => t.category === cat.name);
    const completed = catTasks.filter((t) => t.status === "completed").length;
    const partial = catTasks.filter((t) => t.status === "partially_completed").length;
    return {
      category: cat.name,
      color: cat.color,
      planned: catTasks.length,
      completed,
      partial,
      rate: catTasks.length > 0 ? Number(((completed / catTasks.length) * 100).toFixed(1)) : 0,
    };
  });

  const milestonesTotal = (milestones ?? []).length;
  const milestonesCompleted = (milestones ?? []).filter((m) => m.is_completed).length;

  const roadmapCompleted = (topics ?? []).filter(
    (t) => t.status === "completed" || t.status === "revised"
  ).length;

  return NextResponse.json({
    streak: {
      active: profile?.active_streak ?? 0,
      longest: profile?.longest_streak ?? 0,
    },
    totals: {
      dsaSolved: dailySeries.reduce((a, b) => a + b.dsaSolved, 0),
      pythonPrograms: dailySeries.reduce((a, b) => a + b.pythonPrograms, 0),
      studyHours30d: Number(dailySeries.reduce((a, b) => a + b.studyHours, 0).toFixed(1)),
      milestonesCompleted,
      milestonesTotal,
      roadmapCompleted,
      roadmapTotal: (topics ?? []).length,
    },
    dailySeries,
    weeklySeries,
    categoryProgress,
  });
}
