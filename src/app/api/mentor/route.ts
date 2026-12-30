import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateMentorReview } from "@/lib/mentor/mentor-engine";
import {
  getLocalDateTimeParts,
  shiftCalendarDate,
} from "@/lib/notifications/timezone";

export async function GET() {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { data: reviews, error } = await supabase
    .from("ai_mentor_reviews")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(15);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    reviews: reviews ?? [],
    llmConfigured: Boolean(process.env.LLM_API_KEY),
  });
}

export async function POST(request: NextRequest) {
  const { supabase, user, profile } = await getAuthenticatedContext();
  if (!user || !profile) return unauthorizedResponse();

  const rl = checkRateLimit(`mentor:${user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Wait a moment before requesting another review." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const focusQuestion =
    typeof body?.focusQuestion === "string"
      ? body.focusQuestion.trim().slice(0, 500)
      : "";

  const tz = profile.timezone || "Asia/Kolkata";
  const today = getLocalDateTimeParts(new Date(), tz).localDate;
  const start14 = shiftCalendarDate(today, -14);

  const [
    { data: recentTasks },
    { data: recentReports },
    { data: topics },
    { data: projects },
  ] = await Promise.all([
    supabase
      .from("daily_tasks")
      .select("*")
      .eq("user_id", user.id)
      .gte("task_date", start14)
      .order("task_date", { ascending: false }),
    supabase
      .from("progress_reports")
      .select("*")
      .eq("user_id", user.id)
      .order("report_date", { ascending: false })
      .limit(14),
    supabase.from("learning_topics").select("*").eq("user_id", user.id),
    supabase.from("projects").select("*").eq("user_id", user.id),
  ]);

  const result = await generateMentorReview({
    profile,
    recentTasks: recentTasks ?? [],
    recentReports: recentReports ?? [],
    topics: topics ?? [],
    projects: projects ?? [],
    focusQuestion,
  });

  const { data: saved, error } = await supabase
    .from("ai_mentor_reviews")
    .insert({
      user_id: user.id,
      review_date: today,
      prompt_focus: focusQuestion || "Daily Accountability Review",
      feedback: result.feedback,
      model_used: result.modelUsed,
      context_snapshot: result.contextSnapshot,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ review: saved });
}
