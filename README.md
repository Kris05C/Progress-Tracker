# CareerPilot – AI Career Accountability & Learning Tracker

**CareerPilot** is a full-stack, production-minded career accountability and engineering execution system designed to build daily discipline for AI Engineering internships and 3rd-year Pre-Placement Offers (PPOs).

## Core Architecture

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui-pattern Radix primitives, Lucide icons, Recharts analytics, `next-themes` (dark/light), and installable PWA (`src/app/manifest.ts` + `public/sw.js`).
- **Backend & Database:** Next.js API Route Handlers + Supabase PostgreSQL with Row Level Security (`auth.uid() = user_id`), UUID primary keys, and Supabase Authentication (Sign up, Login, Logout, Forgot Password, Password Reset).
- **Automated Notification Engine:**
  - **10:25 PM IST (`22:25` `Asia/Kolkata`) – Daily Learning Planner:** Clicking opens `/planner`.
  - **10:00 AM IST (`10:00` `Asia/Kolkata`) – Daily Progress Auditor:** Clicking opens `/progress?date=<yesterday>`.
  - Server-side minute-level scheduler (`src/lib/notifications/scheduler-service.ts`) supporting Web Push (VAPID), automatic in-app fallback, optional email fallback (Resend), deterministic deduplication (`userId:scheduleId:localDate:channel`), controlled exponential backoff retries, automatic deactivation of `404`/`410` stale subscriptions, and full audit logging in `notification_deliveries`.
  - **Delivery Caveat:** External Web Push delivery depends on browser push services (FCM/APNs/Mozilla), device power management, OS battery optimization, and network connectivity; delivery may be delayed by OS/browser restrictions even when the server scheduler fires on time.

---

## Prerequisites

- Node.js 20+ (tested on Node v26)
- A Supabase project (PostgreSQL + Auth)
- VAPID key pair for Web Push (`npm run generate:vapid`)
- Optional: Resend API key (`EMAIL_API_KEY`) for email fallback, LLM API key (`LLM_API_KEY`) for AI Career Mentor

---

## Installation & Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Generate VAPID Keys & Configure Environment Variables

Copy `.env.example` to `.env.local` and generate VAPID keys:

```bash
cp .env.example .env.local
npm run generate:vapid
```

Fill in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

NEXT_PUBLIC_VAPID_PUBLIC_KEY=your-vapid-public-key
VAPID_PRIVATE_KEY=your-vapid-private-key
VAPID_SUBJECT=mailto:you@example.com

SCHEDULER_SECRET=your-random-32-byte-secret
APP_BASE_URL=http://localhost:3000

# Optional integrations
LLM_API_KEY=
LLM_API_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
EMAIL_API_KEY=
EMAIL_FROM=CareerPilot <noreply@yourdomain.com>
```

> **Security:** Never expose `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, `SCHEDULER_SECRET`, `LLM_API_KEY`, or `EMAIL_API_KEY` in client components or source control.

### 3. Database Setup (Supabase Migrations)

Run the SQL migrations in order in the **Supabase SQL Editor** (or via Supabase CLI `supabase db push`):

1. `supabase/migrations/0001_initial_schema.sql` — Creates all 16+ PostgreSQL tables, indexes, constraints, `updated_at` triggers, and strict Row Level Security policies.
2. `supabase/migrations/0002_seed_functions_and_triggers.sql` — Creates `initialize_user_workspace(...)` and the `auth.users` signup trigger that provisions each new user's 2 default IST schedules (`22:25` & `10:00`), 7 learning categories, and all 5 career roadmap tracks (DSA with C++, Python, Full-Stack Development, AI Engineering, Core CS).
3. `supabase/migrations/0003_pg_cron_scheduler.sql` — Template for minute-level `pg_cron` + `pg_net` scheduling in Supabase.

Also configure **Authentication → URL Configuration** in Supabase Dashboard:
- Site URL: `http://localhost:3000` (or your Vercel URL)
- Redirect URLs: `http://localhost:3000/auth/callback`, `https://your-app.vercel.app/auth/callback`

---

## Local Development

Start the Next.js server:

```bash
npm run dev
```

To run the minute-level server-side notification scheduler locally in a second terminal:

```bash
npm run scheduler
```

Visit `http://localhost:3000`, register an account, and inspect `/notifications` to subscribe your browser and test Web Push / In-App delivery.

---

## Testing & Quality Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Persistent Scheduler Configuration (Production)

Choose one of the following minute-level scheduler options (all invoke `POST /api/scheduler/tick` with `Authorization: Bearer <SCHEDULER_SECRET>`):

1. **Supabase `pg_cron` + `pg_net` (Recommended for Free/Pro):**
   Uncomment and run the `cron.schedule('* * * * *', ...)` block in `supabase/migrations/0003_pg_cron_scheduler.sql` with your deployed `APP_BASE_URL` and `SCHEDULER_SECRET`.
2. **Supabase Edge Function (`supabase/functions/notification-scheduler/index.ts`):**
   Deploy with `supabase functions deploy notification-scheduler` and set `APP_BASE_URL` & `SCHEDULER_SECRET` secrets.
3. **Trigger.dev (`src/trigger/notification-scheduler.ts`):**
   Register `careerpilot-notification-scheduler` on `* * * * *`.
4. **Standalone Worker (`scripts/scheduler-worker.ts`):**
   Run `npm run scheduler` on Railway, Fly.io, or any VPS.

---

## Vercel Deployment Instructions

1. Push the repository to GitHub and import it into Vercel.
2. Add all variables from `.env.example` to Vercel Project Environment Variables (`APP_BASE_URL` set to your `https://...vercel.app` domain).
3. Deploy and verify `GET /api/health` returns `supabaseConfigured: true` and `vapidConfigured: true`.
4. Configure Supabase `pg_cron` (or Trigger.dev) to call `https://your-app.vercel.app/api/scheduler/tick` every minute.
5. Add your production URL to Supabase Auth Redirect URLs.

---

## Troubleshooting

- **Push permission denied:** Click the lock/site-settings icon in the browser URL bar → Notifications → Allow → reload `/notifications` and subscribe again.
- **iPhone / iOS Web Push:** iOS requires Safari 16.4+ and installing CareerPilot to the Home Screen (**Share → Add to Home Screen**) before Web Push permissions become available.
- **In-app fallback:** Even if push is blocked or unsupported, CareerPilot records every scheduled reminder in `notification_deliveries` (`channel = 'in_app'`) and displays an interactive banner + notification bell inside the app.
- **Backup & Recovery:** Use **Profile & Settings → Export JSON** regularly, and enable Supabase automated daily database backups in production.
