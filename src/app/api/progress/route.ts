import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import {
  getLocalDateTimeParts,
  shiftCalendarDate,
} from "@/lib/notifications/timezone";
import {
  calculateProgressMetrics,
  calculateStreak,
  normalizeTaskAuditStatus,
} from "@/lib/progress/calculations";
import {
  dateStringSchema,
  submitProgressAuditSchema,
} from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const { supabase, user, profile } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const tz = profile?.timezone ?? "Asia/Kolkata";
  const today = getLocalDateTimeParts(new Date(), tz).localDate;
  const yesterday = shiftCalendarDate(today, -1);

  const rawDate = request.nextUrl.searchParams.get("date") ?? yesterday;
  const parsedDate = dateStringSchema.safeParse(rawDate);
  if (!parsedDate.success) {
    return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
  }
  const reportDate = parsedDate.data;

  const [{ data: plan }, { data: tasks }, { data: report }] = await Promise.all([
    supabase
      .from("daily_plans")
      .select("*")
      .eq("user_id", user.id)
      .eq("plan_date", reportDate)
      .maybeSingle(),
    supabase
      .from("daily_tasks")
      .select("*")
      .eq("user_id", user.id)
      .eq("task_date", reportDate)
      .order("sort_order", { ascending: true }),
    supabase
      .from("progress_reports")
      .select("*")
      .eq("user_id", user.id)
      .eq("report_date", reportDate)
      .maybeSingle(),
  ]);

  let taskReviews: unknown[] = [];
  if (report) {
    const { data: reviews } = await supabase
      .from("task_reviews")
      .select("*")
      .eq("user_id", user.id)
      .eq("report_id", report.id);
    taskReviews = reviews ?? [];
  }

  return NextResponse.json({
    reportDate,
    plan: plan ?? null,
    tasks: tasks ?? [],
    report: report ?? null,
    taskReviews,
  });
}

export async function POST(request: NextRequest) {
  const { supabase, user, profile } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = submitProgressAuditSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid progress report payload" },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const { data: plan } = await supabase
    .from("daily_plans")
    .select("*")
    .eq("user_id", user.id)
    .eq("plan_date", input.reportDate)
    .maybeSingle();

  const { data: plannedTasks } = await supabase
    .from("daily_tasks")
    .select("*")
    .eq("user_id", user.id)
    .eq("task_date", input.reportDate);

  const plannedTaskIds = new Set((plannedTasks ?? []).map((t) => t.id));
  const validReviews = input.taskReviews.filter((r) => plannedTaskIds.has(r.taskId));

  // Include any planned tasks not explicitly submitted as not_completed
  const reviewMap = new Map(validReviews.map((r) => [r.taskId, r]));
  const normalizedInputs = (plannedTasks ?? []).map((task) => {
    const r = reviewMap.get(task.id);
    if (!r) {
      return {
        taskId: task.id,
        status: "not_completed" as const,
        codedIndependently: false,
        builtSomething: false,
        tutorialOnly: false,
      };
    }
    return {
      taskId: task.id,
      status: normalizeTaskAuditStatus({
        taskId: task.id,
        status: r.status,
        codedIndependently: r.codedIndependently,
        builtSomething: r.builtSomething,
        tutorialOnly: r.tutorialOnly,
      }),
      codedIndependently: r.codedIndependently,
      builtSomething: r.builtSomething,
      tutorialOnly: r.tutorialOnly,
    };
  });

  const metrics = calculateProgressMetrics(normalizedInputs);

  const { data: report, error: reportErr } = await supabase
    .from("progress_reports")
    .upsert(
      {
        user_id: user.id,
        report_date: input.reportDate,
        plan_id: plan?.id ?? null,
        total_planned: metrics.totalPlanned,
        completed_count: metrics.completedCount,
        partial_count: metrics.partialCount,
        not_completed_count: metrics.notCompletedCount,
        completion_percentage: metrics.completionPercentage,
        partial_percentage: metrics.partialPercentage,
        content_consumed_summary: input.contentConsumedSummary,
        concepts_understood_summary: input.conceptsUnderstoodSummary,
        code_written_summary: input.codeWrittenSummary,
        projects_built_summary: input.projectsBuiltSummary,
        what_learned: input.whatLearned,
        what_built: input.whatBuilt,
        problem_solving_improved: input.problemSolvingImproved,
        difficulties_faced: input.difficultiesFaced,
        missed_commitments_reason: input.missedCommitmentsReason,
        tomorrow_improvements: input.tomorrowImprovements,
        dsa_problems_solved_count: input.dsaProblemsSolvedCount,
        python_programs_count: input.pythonProgramsCount,
        study_minutes: input.studyMinutes,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "user_id,report_date" }
    )
    .select("*")
    .single();

  if (reportErr || !report) {
    return NextResponse.json(
      { error: reportErr?.message ?? "Failed to save progress report" },
      { status: 500 }
    );
  }

  // Upsert per-task reviews and sync daily_tasks.status
  if (validReviews.length > 0) {
    const reviewRows = validReviews.map((r) => {
      const normalizedStatus = normalizeTaskAuditStatus({
        taskId: r.taskId,
        status: r.status,
        codedIndependently: r.codedIndependently,
        builtSomething: r.builtSomething,
        tutorialOnly: r.tutorialOnly,
      });
      return {
        report_id: report.id,
        task_id: r.taskId,
        user_id: user.id,
        status: normalizedStatus,
        did_complete: normalizedStatus === "completed",
        understood_summary: r.understoodSummary,
        coded_independently: r.codedIndependently,
        built_something: r.builtSomething,
        built_details: r.builtDetails,
        difficulties: r.difficulties,
        remaining_incomplete: r.remainingIncomplete,
        tutorial_only: r.tutorialOnly,
      };
    });

    await supabase
      .from("task_reviews")
      .upsert(reviewRows, { onConflict: "report_id,task_id" });

    await Promise.all(
      reviewRows.map((row) =>
        supabase
          .from("daily_tasks")
          .update({ status: row.status })
          .eq("id", row.task_id)
          .eq("user_id", user.id)
      )
    );
  }

  if (plan) {
    await supabase
      .from("daily_plans")
      .update({ status: "audited" })
      .eq("id", plan.id)
      .eq("user_id", user.id);
  }

  // Recalculate streak cleanly from persisted reports
  const { data: allReportDates } = await supabase
    .from("progress_reports")
    .select("report_date")
    .eq("user_id", user.id)
    .order("report_date", { ascending: false })
    .limit(365);

  const tz = profile?.timezone ?? "Asia/Kolkata";
  const todayLocal = getLocalDateTimeParts(new Date(), tz).localDate;
  const yesterdayLocal = shiftCalendarDate(todayLocal, -1);
  const streak = calculateStreak(
    (allReportDates ?? []).map((r) => r.report_date),
    todayLocal,
    yesterdayLocal
  );
  const longestStreak = Math.max(streak, profile?.longest_streak ?? 0);

  await supabase
    .from("profiles")
    .update({
      active_streak: streak,
      longest_streak: longestStreak,
      last_completed_audit_date: input.reportDate,
    })
    .eq("id", user.id);

  await supabase.from("activity_logs").insert({
    user_id: user.id,
    activity_type: "progress_audited",
    entity_type: "progress_report",
    entity_id: report.id,
    title: `Submitted progress audit for ${input.reportDate} (${metrics.completionPercentage}% completed)`,
    metadata: {
      reportDate: input.reportDate,
      completionPercentage: metrics.completionPercentage,
      partialPercentage: metrics.partialPercentage,
    },
  });

  return NextResponse.json({
    report,
    metrics,
    streak,
    longestStreak,
  });
}
