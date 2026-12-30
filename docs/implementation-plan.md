# CareerPilot – AI Career Accountability & Learning Tracker Implementation Plan

**Goal:** Build a complete, production-minded, responsive full-stack web application (`CareerPilot`) using Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Recharts, Supabase (PostgreSQL + Auth + RLS), Web Push API + Service Worker + VAPID, and a persistent server-side scheduler to enforce daily 10:25 PM IST learning planning and 10:00 AM IST progress auditing.

**Architecture:**
- **Frontend:** Next.js 15 App Router (`src/app`), TypeScript, Tailwind CSS v4/v3, shadcn/ui-compatible Radix/CVA components (`src/components/ui`), Lucide icons, Recharts analytics, `next-themes` dark/light mode, and PWA (`manifest.ts` + `public/sw.js`).
- **Backend & Data:** Supabase PostgreSQL with 15+ normalized tables, UUID primary keys, `updated_at` triggers, and strict Row Level Security (`auth.uid() = user_id`). Server-side access via `@supabase/ssr` (authenticated user scope) and service-role admin client strictly isolated to server-side scheduler/admin routines (`src/lib/supabase/admin.ts`).
- **Automated Notification Engine:** Timezone-aware, DST-safe server-side scheduler (`src/lib/notifications/scheduler-service.ts`) invoked by:
  1. Supabase `pg_cron` + `pg_net` -> `/api/scheduler/tick` (or Supabase Edge Function `notification-scheduler`) every minute (`* * * * *`),
  2. Standalone Node worker (`scripts/scheduler-worker.ts`) for local/VPS execution, and
  3. Optional Trigger.dev task (`src/trigger/notification-scheduler.ts`).
  Uses deterministic `delivery_key = ${userId}:${scheduleId}:${localDate}` for duplicate prevention, exponential backoff retries on transient push errors, automatic deactivation of `404`/`410` stale push subscriptions, in-app notification persistence, and optional email fallback (`EMAIL_API_KEY`).

---

## Phased Delivery

### Phase 1: Project Initialization, Design System & Authentication
- Initialize Next.js App Router + TypeScript + Tailwind CSS + shadcn/ui primitives + Lucide + Recharts + `next-themes` + `zod` + `web-push`.
- Build responsive Linear/Notion/Vercel-inspired shell (`src/components/layout/app-shell.tsx`) with collapsible desktop sidebar (all 9 navigation items + AI Mentor), mobile drawer, theme toggle, in-app notification center, and PWA install prompt.
- Implement Supabase Auth pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback`) and Next.js middleware (`src/middleware.ts`) protecting all app routes.
- Build `/dashboard` with real database queries (zero mock data), welcome banner, today's date, current streak, today's targets, yesterday's audit status, completion %, weekly consistency, DSA solved, Python programs completed, projects completed, upcoming targets, and recent activity.

### Phase 2: Database Migrations, RLS, Daily Planner & Progress Audit
- Create SQL migrations (`supabase/migrations/0001_initial_schema.sql`, `0002_seed_functions_and_triggers.sql`, `0003_pg_cron_scheduler.sql`) covering all 15 tables, constraints, indexes, RLS policies, and automatic user onboarding trigger (2 default IST schedules + 5 career roadmap tracks).
- Build Daily Learning Planner (`/planner`, `/api/planner`, `/api/planner/carry-over`) supporting all 7 categories (C++ DSA, Python Programming, Web Development, AI/ML Engineering, Core Computer Science, Projects, Other), priorities, duration, expected outcome, reordering, editing, deletion, saving, and carrying incomplete tasks forward.
- Build Daily Progress Audit (`/progress`, `/api/progress`) supporting morning review of yesterday's plan (including `?date=YYYY-MM-DD` deep-linking from morning notification), 6-question per-task evaluation, Completed / Partially Completed / Not Completed statuses, tutorial-vs-independent-coding enforcement, separate indicators (Content Consumed, Concepts Understood, Code Written, Projects Built), reflection prompts, and exact completion/partial percentage calculation.

### Phase 3: Web Push, Service Worker, VAPID & Persistent Scheduler
- Implement `public/sw.js` handling `push`, `notificationclick` (routing planner notifications to `/planner` and progress audit notifications to `/progress?date=<yesterday>`), and offline shell caching, plus `src/app/manifest.ts` and PWA icons.
- Build Web Push subscription management (`/api/notifications/subscribe`, `/api/notifications/test`, `/api/notifications/preferences`, `/api/notifications/schedules`, `/api/notifications/deliveries`), `/notifications` UI with permission status, browser settings guidance when denied, per-device push toggle, schedule customization, channel selection, and delivery history log.
- Implement server-side scheduler core (`timezone.ts`, `deduplication.ts`, `retry.ts`, `push-sender.ts`, `email-sender.ts`, `scheduler-service.ts`), `/api/scheduler/tick` endpoint, Supabase Edge Function (`supabase/functions/notification-scheduler/index.ts`), and local persistent worker (`scripts/scheduler-worker.ts`).

### Phase 4: Learning Goals Roadmap, Project Tracker & Analytics
- Build `/goals` (`/api/goals`) with the 5 default tracks (DSA with C++, Python, Full-Stack Development, AI Engineering, Core CS), custom topic creation, 5 manual statuses (Not Started, Learning, Practising, Completed, Revised), completion dates, and topic status history.
- Build `/projects` (`/api/projects`, `/api/projects/[id]/milestones`) with full CRUD from idea to deployment, tech stack tags, GitHub & live URLs, features implemented, problems encountered, future improvements, and milestone progress tracking.
- Build `/analytics` (`/api/analytics`) with Recharts visualizations powered strictly by PostgreSQL data: daily task completion, weekly completion, monthly activity, study hours over time, category-wise progress, DSA problems solved over time, Python programs completed, project milestones achieved, and consistency streak.

### Phase 5: Weekly Reports, AI Career Mentor & Profile Settings
- Build `/reports` (`/api/reports/weekly`) computing and storing all 9 weekly performance metrics from real user data.
- Build `/mentor` (`/api/mentor`) optional strict engineering mentor powered by `LLM_API_KEY` (OpenAI-compatible API) using real user plans, audits, roadmap, and projects as context, with an informative deterministic fallback when no API key is configured.
- Build `/settings` (`/api/profile`) for user profile, timezone, target role, theme preference, password update, and JSON data export.

### Phase 6: Verification, Automated Tests & Documentation
- Write comprehensive Vitest unit/integration tests (`tests/`) covering auth guards, RLS/scoping validation, task creation validation, progress calculation & tutorial-only rules, timezone/DST conversion, due-schedule evaluation, duplicate prevention (`delivery_key`), and retry/backoff logic.
- Run TypeScript check (`npx tsc --noEmit`), ESLint (`npm run lint`), Vitest (`npm test`), and production build (`npm run build`).
- Write `.env.example` and detailed `README.md` covering setup, Supabase migrations, VAPID keys, scheduler configuration, local dev, Vercel deployment, and troubleshooting.
