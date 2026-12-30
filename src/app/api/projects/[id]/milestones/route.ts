import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import {
  createMilestoneSchema,
  updateMilestoneSchema,
} from "@/lib/validation/schemas";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { id: projectId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = createMilestoneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid milestone" },
      { status: 400 }
    );
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const { data: milestone, error } = await supabase
    .from("project_milestones")
    .insert({
      project_id: projectId,
      user_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      due_date: parsed.data.dueDate ?? null,
    })
    .select("*")
    .single();

  if (error || !milestone) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to create milestone" },
      { status: 500 }
    );
  }

  return NextResponse.json({ milestone }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const milestoneId = typeof body?.milestoneId === "string" ? body.milestoneId : "";
  if (!milestoneId) {
    return NextResponse.json({ error: "milestoneId is required" }, { status: 400 });
  }

  const parsed = updateMilestoneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid milestone update" },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.description !== undefined)
    updates.description = parsed.data.description;
  if (parsed.data.dueDate !== undefined) updates.due_date = parsed.data.dueDate;
  if (parsed.data.isCompleted !== undefined) {
    updates.is_completed = parsed.data.isCompleted;
    updates.completed_at = parsed.data.isCompleted ? new Date().toISOString() : null;
  }

  const { data: milestone, error } = await supabase
    .from("project_milestones")
    .update(updates)
    .eq("id", milestoneId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !milestone) {
    return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  }

  return NextResponse.json({ milestone });
}

export async function DELETE(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const milestoneId = request.nextUrl.searchParams.get("milestoneId");
  if (!milestoneId) {
    return NextResponse.json({ error: "milestoneId is required" }, { status: 400 });
  }

  const { error } = await supabase
    .from("project_milestones")
    .delete()
    .eq("id", milestoneId)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
