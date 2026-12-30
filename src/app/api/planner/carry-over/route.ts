import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { carryOverTasksSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = carryOverTasksSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid carry-over payload" }, { status: 400 });
  }

  const { fromDate, toDate } = parsed.data;
  if (fromDate === toDate) {
    return NextResponse.json(
      { error: "Source and destination dates must differ" },
      { status: 400 }
    );
  }

  const { data: incompleteTasks, error: fetchErr } = await supabase
    .from("daily_tasks")
    .select("*")
    .eq("user_id", user.id)
    .eq("task_date", fromDate)
    .in("status", ["planned", "partially_completed", "not_completed"])
    .order("sort_order", { ascending: true });

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  }

  if (!incompleteTasks || incompleteTasks.length === 0) {
    return NextResponse.json({ copiedCount: 0, tasks: [] });
  }

  const { data: existingTargetTasks } = await supabase
    .from("daily_tasks")
    .select("carried_over_from_task_id, sort_order")
    .eq("user_id", user.id)
    .eq("task_date", toDate);

  const alreadyCopiedIds = new Set(
    (existingTargetTasks ?? [])
      .map((t) => t.carried_over_from_task_id)
      .filter(Boolean)
  );

  const toCopy = incompleteTasks.filter((t) => !alreadyCopiedIds.has(t.id));
  if (toCopy.length === 0) {
    return NextResponse.json({ copiedCount: 0, tasks: [] });
  }

  const { data: targetPlan, error: planErr } = await supabase
    .from("daily_plans")
    .upsert(
      {
        user_id: user.id,
        plan_date: toDate,
        status: "active",
      },
      { onConflict: "user_id,plan_date" }
    )
    .select("*")
    .single();

  if (planErr || !targetPlan) {
    return NextResponse.json(
      { error: planErr?.message ?? "Could not prepare target day plan" },
      { status: 500 }
    );
  }

  const baseOrder =
    existingTargetTasks && existingTargetTasks.length > 0
      ? Math.max(...existingTargetTasks.map((t) => t.sort_order ?? 0)) + 1
      : 0;

  const insertRows = toCopy.map((t, idx) => ({
    plan_id: targetPlan.id,
    user_id: user.id,
    title: t.title,
    category: t.category,
    description: t.description,
    priority: t.priority,
    estimated_minutes: t.estimated_minutes,
    expected_outcome: t.expected_outcome,
    task_date: toDate,
    status: "planned",
    sort_order: baseOrder + idx,
    carried_over_from_task_id: t.id,
  }));

  const { data: inserted, error: insertErr } = await supabase
    .from("daily_tasks")
    .insert(insertRows)
    .select("*");

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  await supabase.from("activity_logs").insert({
    user_id: user.id,
    activity_type: "tasks_carried_over",
    entity_type: "daily_plan",
    entity_id: targetPlan.id,
    title: `Carried over ${inserted?.length ?? 0} incomplete task(s) from ${fromDate} to ${toDate}`,
    metadata: { fromDate, toDate, count: inserted?.length ?? 0 },
  });

  return NextResponse.json({
    copiedCount: inserted?.length ?? 0,
    tasks: inserted ?? [],
  });
}
