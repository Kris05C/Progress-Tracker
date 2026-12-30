import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, unauthorizedResponse } from "@/lib/auth/session";
import { updateTopicSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateTopicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid topic update" },
      { status: 400 }
    );
  }

  const { data: existing } = await supabase
    .from("learning_topics")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  const now = new Date().toISOString();

  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;
  if (parsed.data.description !== undefined)
    updates.description = parsed.data.description;

  if (parsed.data.status !== undefined) {
    updates.status = parsed.data.status;
    if (parsed.data.status !== "not_started" && !existing.started_at) {
      updates.started_at = now;
    }
    if (parsed.data.status === "completed") {
      updates.completed_at = existing.completed_at ?? now;
    }
    if (parsed.data.status === "revised") {
      updates.last_revised_at = now;
      if (!existing.completed_at) updates.completed_at = now;
    }
  }

  const { data: topic, error } = await supabase
    .from("learning_topics")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !topic) {
    return NextResponse.json(
      { error: error?.message ?? "Update failed" },
      { status: 500 }
    );
  }

  if (parsed.data.status && parsed.data.status !== existing.status) {
    await Promise.all([
      supabase.from("topic_history").insert({
        user_id: user.id,
        topic_id: topic.id,
        previous_status: existing.status,
        new_status: parsed.data.status,
        note: parsed.data.notes ?? "",
      }),
      supabase.from("activity_logs").insert({
        user_id: user.id,
        activity_type: "topic_status_changed",
        entity_type: "learning_topic",
        entity_id: topic.id,
        title: `Roadmap [${topic.track_name}] ${topic.title}: ${existing.status} -> ${parsed.data.status}`,
      }),
    ]);
  }

  return NextResponse.json({ topic });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const { error } = await supabase
    .from("learning_topics")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("is_custom", true);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
