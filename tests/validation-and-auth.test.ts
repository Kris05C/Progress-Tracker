import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createTaskSchema,
  createProjectSchema,
  updateScheduleSchema,
} from "@/lib/validation/schemas";
import { checkRateLimit } from "@/lib/rate-limit";

describe("Validation, Rate Limiting & RLS Security Schema", () => {
  it("validates daily task creation payload across categories", () => {
    const valid = createTaskSchema.safeParse({
      planDate: "2026-12-30",
      title: "Solve 2 array problems in C++",
      category: "C++ DSA",
      priority: "high",
      estimatedMinutes: 60,
      expectedOutcome: "2 accepted solutions",
    });
    expect(valid.success).toBe(true);

    const invalid = createTaskSchema.safeParse({
      planDate: "30-12-2026",
      title: "",
      category: "Unknown",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates project creation and notification schedule payloads", () => {
    const project = createProjectSchema.safeParse({
      name: "CareerPilot",
      techStack: ["Next.js", "Supabase", "PostgreSQL"],
      status: "in_progress",
    });
    expect(project.success).toBe(true);

    const badSched = updateScheduleSchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      isEnabled: true,
      scheduledTime: "22:25",
      timezone: "Invalid/Zone",
      channels: ["push"],
    });
    expect(badSched.success).toBe(false);
  });

  it("enforces rate limiting thresholds cleanly", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });

  it("enforces Row Level Security on every user-owned PostgreSQL table in migrations", () => {
    const sqlPath = path.join(
      process.cwd(),
      "supabase",
      "migrations",
      "0001_initial_schema.sql"
    );
    const sql = fs.readFileSync(sqlPath, "utf8");

    const tables = [
      "profiles",
      "learning_categories",
      "learning_topics",
      "topic_history",
      "daily_plans",
      "daily_tasks",
      "progress_reports",
      "task_reviews",
      "projects",
      "project_milestones",
      "notification_preferences",
      "notification_schedules",
      "push_subscriptions",
      "notification_deliveries",
      "weekly_reports",
      "activity_logs",
      "ai_mentor_reviews",
    ];

    for (const table of tables) {
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
      expect(sql).toContain(`ON public.${table}`);
    }
    expect(sql).toContain("auth.uid() = user_id");
    expect(sql).toContain("auth.uid() = id");
  });
});
