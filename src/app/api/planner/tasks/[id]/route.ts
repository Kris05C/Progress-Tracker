import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { updateTaskSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
      { status: 400 }
    );
  }

  const updateFields: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updateFields.title = parsed.data.title;
  if (parsed.data.category !== undefined) updateFields.category = parsed.data.category;
  if (parsed.data.description !== undefined)
    updateFields.description = parsed.data.description;
  if (parsed.data.priority !== undefined) updateFields.priority = parsed.data.priority;
  if (parsed.data.estimatedMinutes !== undefined)
    updateFields.estimated_minutes = parsed.data.estimatedMinutes;
  if (parsed.data.expectedOutcome !== undefined)
    updateFields.expected_outcome = parsed.data.expectedOutcome;
  if (parsed.data.status !== undefined) updateFields.status = parsed.data.status;
  if (parsed.data.sortOrder !== undefined)
    updateFields.sort_order = parsed.data.sortOrder;

  const { data: task, error } = await supabase
    .from("daily_tasks")
    .update(updateFields)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  return NextResponse.json({ task });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const { error } = await supabase
    .from("daily_tasks")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
