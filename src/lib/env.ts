export function getPublicEnv() {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
  };
}

export function isSupabaseConfigured(): boolean {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      !supabaseUrl.includes("your-project-ref") &&
      !supabaseAnonKey.includes("your-supabase-anon-key")
  );
}

export function getServerEnv() {
  return {
    ...getPublicEnv(),
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
    vapidSubject: process.env.VAPID_SUBJECT ?? "mailto:admin@careerpilot.local",
    schedulerSecret: process.env.SCHEDULER_SECRET ?? "",
    llmApiKey: process.env.LLM_API_KEY ?? "",
    llmApiBaseUrl: process.env.LLM_API_BASE_URL ?? "https://api.openai.com/v1",
    llmModel: process.env.LLM_MODEL ?? "gpt-4o-mini",
    emailApiKey: process.env.EMAIL_API_KEY ?? "",
    emailFrom: process.env.EMAIL_FROM ?? "CareerPilot <onboarding@resend.dev>",
    appBaseUrl: process.env.APP_BASE_URL ?? "http://localhost:3000",
  };
}
