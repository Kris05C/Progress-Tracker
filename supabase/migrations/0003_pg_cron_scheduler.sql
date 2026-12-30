-- CareerPilot: Migration 0003 - Minute-Level Persistent Scheduler via Supabase pg_cron + pg_net
-- Run this after deploying your app (or Supabase Edge Function) and replacing the placeholder URL and secret.
-- Note: On Supabase, enable pg_cron and pg_net in Dashboard -> Database -> Extensions, or via SQL below.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Optional: store secrets in Supabase Vault instead of inline SQL:
-- SELECT vault.create_secret('https://your-careerpilot-domain.vercel.app/api/scheduler/tick', 'careerpilot_scheduler_url');
-- SELECT vault.create_secret('your-scheduler-secret', 'careerpilot_scheduler_secret');

-- Example minute-level cron job calling Next.js /api/scheduler/tick (or Supabase Edge Function)
-- Replace <APP_BASE_URL> and <SCHEDULER_SECRET> before executing in Supabase SQL Editor.
/*
SELECT cron.schedule(
  'careerpilot-notification-scheduler-every-minute',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := '<APP_BASE_URL>/api/scheduler/tick',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <SCHEDULER_SECRET>'
    ),
    body := jsonb_build_object('source', 'supabase_pg_cron', 'triggered_at', NOW())
  );
  $$
);
*/
