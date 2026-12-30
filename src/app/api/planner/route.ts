import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { getLocalDateTimeParts } from "@/lib/notifications/timezone";
import {
  createTaskSchema,
  dateStringSchema,
  reorderTasksSchema,
} from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const { supabase, user, profile } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const tz = profile?.timezone ?? "Asia/Kolkata";
  const defaultDate = getLocalDateTimeParts(new Date(), tz).localDate;
  const rawDate = request.nextUrl.searchParams.get("date") ?? defaultDate;

  const parsedDate = dateStringSchema.safeParse(rawDate);
  if (!parsedDate.success) {
    return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
  }

  const planDate = parsedDate.data;

  const { data: plan } = await supabase
    .from("daily_plans")
    .select("*")
    .eq("user_id", user.id)
    .eq("plan_date", planDate)
    .maybeSingle();

  const { data: tasks, error: tasksErr } = await supabase
    .from("daily_tasks")
    .select("*")
    .eq("user_id", user.id)
    .eq("task_date", planDate)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (tasksErr) {
    return NextResponse.json({ error: tasksErr.message }, { status: 500 });
  }

  return NextResponse.json({
    planDate,
    plan: plan ?? null,
    tasks: tasks ?? [],
  });
}

export async function POST(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid task payload" },
      { status: 400 }
    );
  }

  const input = parsed.data;

  // Ensure daily_plan exists for (user_id, plan_date)
  const { data: plan, error: planErr } = await supabase
    .from("daily_plans")
    .upsert(
      {
        user_id: user.id,
        plan_date: input.planDate,
        status: "active",
      },
      { onConflict: "user_id,plan_date" }
    )
    .select("*")
    .single();

  if (planErr || !plan) {
    return NextResponse.json(
      { error: planErr?.message ?? "Could not create daily plan" },
      { status: 500 }
    );
  }

  const { data: maxOrderRow } = await supabase
    .from("daily_tasks")
    .select("sort_order")
    .eq("plan_id", plan.id)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = (maxOrderRow?.sort_order ?? -1) + 1;

  const { data: task, error: taskErr } = await supabase
    .from("daily_tasks")
    .insert({
      plan_id: plan.id,
      user_id: user.id,
      title: input.title,
      category: input.category,
      description: input.description,
      priority: input.priority,
      estimated_minutes: input.estimatedMinutes,
      expected_outcome: input.expectedOutcome,
      task_date: input.planDate,
      status: "planned",
      sort_order: nextOrder,
    })
    .select("*")
    .single();

  if (taskErr || !task) {
    return NextResponse.json(
      { error: taskErr?.message ?? "Failed to create task" },
      { status: 500 }
    );
  }

  await supabase.from("activity_logs").insert({
    user_id: user.id,
    activity_type: "task_planned",
    entity_type: "daily_task",
    entity_id: task.id,
    title: `Planned [${task.category}]: ${task.title}`,
    metadata: { planDate: input.planDate, priority: input.priority },
  });

  return NextResponse.json({ plan, task }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);

  // Reorder tasks
  if (body && Array.isArray(body.orderedIds)) {
    const parsed = reorderTasksSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reorder payload" }, { status: 400 });
    }

    const updates = parsed.data.orderedIds.map((id, index) =>
      supabase
        .from("daily_tasks")
        .update({ sort_order: index })
        .eq("id", id)
        .eq("user_id", user.id)
        .eq("task_date", parsed.data.planDate)
    );

    await Promise.all(updates);
    return NextResponse.json({ ok: true });
  }

  // Save plan commitment note / status
  const planDateResult = dateStringSchema.safeParse(body?.planDate);
  if (!planDateResult.success) {
    return NextResponse.json({ error: "Invalid planDate" }, { status: 400 });
  }

  const commitmentNote =
    typeof body?.commitmentNote === "string" ? body.commitmentNote.slice(0, 2000) : "";

  const { data: plan, error } = await supabase
    .from("daily_plans")
    .upsert(
      {
        user_id: user.id,
        plan_date: planDateResult.data,
        commitment_note: commitmentNote,
        status: "active",
      },
      { onConflict: "user_id,plan_date" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("activity_logs").insert({
    user_id: user.id,
    activity_type: "plan_saved",
    entity_type: "daily_plan",
    entity_id: plan.id,
    title: `Saved daily plan for ${planDateResult.data}`,
    metadata: { planDate: planDateResult.data },
  });

  return NextResponse.json({ plan });
}
