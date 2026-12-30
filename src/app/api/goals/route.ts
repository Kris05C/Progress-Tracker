import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { createTopicSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const [{ data: topics, error: topicsErr }, { data: history }] = await Promise.all([
    supabase
      .from("learning_topics")
      .select("*")
      .eq("user_id", user.id)
      .order("track_name", { ascending: true })
      .order("sort_order", { ascending: true }),
    supabase
      .from("topic_history")
      .select("*")
      .eq("user_id", user.id)
      .order("changed_at", { ascending: false })
      .limit(40),
  ]);

  if (topicsErr) {
    return NextResponse.json({ error: topicsErr.message }, { status: 500 });
  }

  return NextResponse.json({
    topics: topics ?? [],
    history: history ?? [],
  });
}

export async function POST(request: NextRequest) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = createTopicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid topic payload" },
      { status: 400 }
    );
  }

  const { data: maxOrder } = await supabase
    .from("learning_topics")
    .select("sort_order")
    .eq("user_id", user.id)
    .eq("track_name", parsed.data.trackName)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: topic, error } = await supabase
    .from("learning_topics")
    .insert({
      user_id: user.id,
      track_name: parsed.data.trackName,
      title: parsed.data.title,
      description: parsed.data.description,
      status: "not_started",
      sort_order: (maxOrder?.sort_order ?? 0) + 1,
      is_custom: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await supabase.from("activity_logs").insert({
    user_id: user.id,
    activity_type: "topic_added",
    entity_type: "learning_topic",
    entity_id: topic.id,
    title: `Added roadmap topic [${topic.track_name}]: ${topic.title}`,
  });

  return NextResponse.json({ topic }, { status: 201 });
}
