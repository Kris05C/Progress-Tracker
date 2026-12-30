import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { profileUpdateSchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const { supabase, user, profile } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  if (request.nextUrl.searchParams.get("export") === "1") {
    const [
      { data: plans },
      { data: tasks },
      { data: reports },
      { data: topics },
      { data: projects },
      { data: weeklyReports },
    ] = await Promise.all([
      supabase.from("daily_plans").select("*").eq("user_id", user.id),
      supabase.from("daily_tasks").select("*").eq("user_id", user.id),
      supabase.from("progress_reports").select("*").eq("user_id", user.id),
      supabase.from("learning_topics").select("*").eq("user_id", user.id),
      supabase
        .from("projects")
        .select("*, project_milestones(*)")
        .eq("user_id", user.id),
      supabase.from("weekly_reports").select("*").eq("user_id", user.id),
    ]);

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      profile,
      plans: plans ?? [],
      tasks: tasks ?? [],
      progressReports: reports ?? [],
      learningTopics: topics ?? [],
      projects: projects ?? [],
      weeklyReports: weeklyReports ?? [],
    });
  }

  return NextResponse.json({ profile });
}

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const { data: profile, error } = await supabase
    .from("profiles")
    .update({
      full_name: d.fullName,
      timezone: d.timezone,
      target_role: d.targetRole,
      target_graduation_year: d.targetGraduationYear ?? null,
      daily_study_target_minutes: d.dailyStudyTargetMinutes,
    })
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ profile });
}
