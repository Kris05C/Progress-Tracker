import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Ensures a newly authenticated user has their profile, default notification schedules
 * (22:25 IST & 10:00 IST), categories, and 5 default career roadmap tracks initialized.
 * Safe and idempotent to call on authenticated page loads if the DB trigger didn't run.
 */
export async function ensureUserWorkspace(
  supabase: SupabaseClient,
  user: User
): Promise<void> {
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (existingProfile) return;

  const fullName =
    (user.user_metadata?.full_name as string | undefined) || "Engineer";

  await supabase.rpc("initialize_user_workspace", {
    target_user_id: user.id,
    user_email: user.email ?? "",
    user_full_name: fullName,
  });
}
