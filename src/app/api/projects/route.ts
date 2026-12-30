import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { createProjectSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { data: projects, error } = await supabase
    .from("projects")
    .select("*, project_milestones(*)")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ projects: projects ?? [] });
}

export async function POST(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid project payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const { data: project, error } = await supabase
    .from("projects")
    .insert({
      user_id: user.id,
      name: d.name,
      description: d.description,
      tech_stack: d.techStack,
      github_url: d.githubUrl,
      live_url: d.liveUrl,
      start_date: d.startDate ?? null,
      completion_date: d.completionDate ?? null,
      status: d.status,
      features_implemented: d.featuresImplemented,
      problems_encountered: d.problemsEncountered,
      future_improvements: d.futureImprovements,
    })
    .select("*, project_milestones(*)")
    .single();

  if (error || !project) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to create project" },
      { status: 500 }
    );
  }

  await supabase.from("activity_logs").insert({
    user_id: user.id,
    activity_type: "project_created",
    entity_type: "project",
    entity_id: project.id,
    title: `Created project: ${project.name}`,
  });

  return NextResponse.json({ project }, { status: 201 });
}
