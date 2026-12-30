import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { updateProjectSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid project update" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  if (d.name !== undefined) updates.name = d.name;
  if (d.description !== undefined) updates.description = d.description;
  if (d.techStack !== undefined) updates.tech_stack = d.techStack;
  if (d.githubUrl !== undefined) updates.github_url = d.githubUrl;
  if (d.liveUrl !== undefined) updates.live_url = d.liveUrl;
  if (d.startDate !== undefined) updates.start_date = d.startDate;
  if (d.completionDate !== undefined) updates.completion_date = d.completionDate;
  if (d.status !== undefined) updates.status = d.status;
  if (d.featuresImplemented !== undefined)
    updates.features_implemented = d.featuresImplemented;
  if (d.problemsEncountered !== undefined)
    updates.problems_encountered = d.problemsEncountered;
  if (d.futureImprovements !== undefined)
    updates.future_improvements = d.futureImprovements;

  const { data: project, error } = await supabase
    .from("projects")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, project_milestones(*)")
    .single();

  if (error || !project) {
    return NextResponse.json(
      { error: error?.message ?? "Project not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ project });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
