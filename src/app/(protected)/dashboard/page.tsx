import Link from "next/link";
import {
  Flame,
  CalendarCheck2,
  ClipboardCheck,
  Code2,
  Terminal,
  FolderGit2,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  Bot,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import {
  getLocalDateTimeParts,
  shiftCalendarDate,
} from "@/lib/notifications/timezone";
import { formatDisplayDate, formatDuration } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  ActivityLog,
  DailyTask,
  Profile,
  ProgressReport,
  Project,
} from "@/types/database";

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const profile = profileRow as Profile;
  const tz = profile?.timezone ?? "Asia/Kolkata";
  const today = getLocalDateTimeParts(new Date(), tz).localDate;
  const yesterday = shiftCalendarDate(today, -1);
  const weekStart = shiftCalendarDate(today, -6);

  const [
    { data: todayTasks },
    { data: upcomingTasks },
    { data: yesterdayReport },
    { data: allReports },
    { data: weekReports },
    { data: projects },
    { data: recentActivity },
  ] = await Promise.all([
    supabase
      .from("daily_tasks")
      .select("*")
      .eq("user_id", user.id)
      .eq("task_date", today)
      .order("sort_order", { ascending: true }),
    supabase
      .from("daily_tasks")
      .select("*")
      .eq("user_id", user.id)
      .gt("task_date", today)
      .order("task_date", { ascending: true })
      .order("sort_order", { ascending: true })
      .limit(6),
    supabase
      .from("progress_reports")
      .select("*")
      .eq("user_id", user.id)
      .eq("report_date", yesterday)
      .maybeSingle(),
    supabase
      .from("progress_reports")
      .select("dsa_problems_solved_count, python_programs_count, completion_percentage")
      .eq("user_id", user.id),
    supabase
      .from("progress_reports")
      .select("report_date, completion_percentage")
      .eq("user_id", user.id)
      .gte("report_date", weekStart),
    supabase.from("projects").select("id, status").eq("user_id", user.id),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const tasksToday = (todayTasks ?? []) as DailyTask[];
  const upcoming = (upcomingTasks ?? []) as DailyTask[];
  const yReport = (yesterdayReport as ProgressReport | null) ?? null;
  const activities = (recentActivity ?? []) as ActivityLog[];
  const projectRows = (projects ?? []) as Pick<Project, "id" | "status">[];

  const totalDsaSolved = (allReports ?? []).reduce(
    (sum, r) => sum + (r.dsa_problems_solved_count || 0),
    0
  );
  const totalPythonCompleted = (allReports ?? []).reduce(
    (sum, r) => sum + (r.python_programs_count || 0),
    0
  );
  const projectsCompleted = projectRows.filter(
    (p) => p.status === "completed" || p.status === "deployed"
  ).length;

  const todayCompleted = tasksToday.filter((t) => t.status === "completed").length;
  const dailyCompletionPct =
    tasksToday.length > 0
      ? Math.round((todayCompleted / tasksToday.length) * 100)
      : yReport
      ? Math.round(Number(yReport.completion_percentage))
      : 0;

  const weeklyConsistencyPct = Math.round(((weekReports ?? []).length / 7) * 100);

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/50 p-6">
        <div className="space-y-1">
          <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
            {formatDisplayDate(today, tz)} • {tz}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Welcome back, Engineer! Small daily execution creates extraordinary career results.
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Target: {profile?.target_role ?? "AI Engineer & 3rd-Year PPO Candidate"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" asChild>
            <Link href={`/progress?date=${yesterday}`}>
              <ClipboardCheck className="h-4 w-4" />
              Morning Audit
            </Link>
          </Button>
          <Button asChild>
            <Link href="/planner">
              <CalendarCheck2 className="h-4 w-4" />
              Plan Today
            </Link>
          </Button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Current Streak</span>
              <Flame className="h-4 w-4 text-amber-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-mono">
              {profile?.active_streak ?? 0} days
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Longest: {profile?.longest_streak ?? 0} days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Daily Completion</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-mono">{dailyCompletionPct}%</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {tasksToday.length > 0
                ? `${todayCompleted}/${tasksToday.length} today's tasks`
                : yReport
                ? `From yesterday's audit`
                : "No tasks logged yet"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Weekly Consistency</span>
              <TrendingUp className="h-4 w-4 text-blue-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-mono">
              {weeklyConsistencyPct}%
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {(weekReports ?? []).length}/7 audits in last 7 days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Yesterday&apos;s Audit</span>
              <ClipboardCheck className="h-4 w-4 text-violet-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-mono">
              {yReport ? `${Math.round(Number(yReport.completion_percentage))}%` : "Pending"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href={`/progress?date=${yesterday}`}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              {yReport ? "Review audit" : "Submit yesterday's audit"}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Engineering Output Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Total C++ DSA Problems Solved
              </div>
              <div className="text-2xl font-bold font-mono mt-1">{totalDsaSolved}</div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Code2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Python Programs Completed
              </div>
              <div className="text-2xl font-bold font-mono mt-1">
                {totalPythonCompleted}
              </div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Terminal className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Projects Completed / Deployed
              </div>
              <div className="text-2xl font-bold font-mono mt-1">
                {projectsCompleted}
                <span className="text-sm font-normal text-zinc-500">
                  {" "}
                  / {projectRows.length}
                </span>
              </div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <FolderGit2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Split: Today's Targets + Upcoming + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Today&apos;s Learning Targets</CardTitle>
              <CardDescription>
                {tasksToday.length} planned task(s) for {formatDisplayDate(today, tz)}
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/planner">Manage Plan</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {tasksToday.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-3">
                <AlertCircle className="h-8 w-8 mx-auto text-zinc-400" />
                <div className="text-sm font-medium">No learning targets set for today</div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                  Commit to concrete C++ DSA, Python, Web Development, or AI Engineering
                  tasks in your Daily Planner.
                </p>
                <Button size="sm" asChild>
                  <Link href="/planner">Create Today&apos;s Plan</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {tasksToday.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-zinc-200/80 dark:border-zinc-800/80 p-3.5"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{task.category}</Badge>
                        <Badge
                          variant={
                            task.priority === "high"
                              ? "danger"
                              : task.priority === "medium"
                              ? "warning"
                              : "secondary"
                          }
                        >
                          {task.priority}
                        </Badge>
                        <span className="text-xs text-zinc-500 inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDuration(task.estimated_minutes)}
                        </span>
                      </div>
                      <div className="text-sm font-medium">{task.title}</div>
                      {task.expected_outcome && (
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          Outcome: {task.expected_outcome}
                        </div>
                      )}
                    </div>
                    <Badge
                      variant={
                        task.status === "completed"
                          ? "success"
                          : task.status === "partially_completed"
                          ? "warning"
                          : task.status === "not_completed"
                          ? "danger"
                          : "secondary"
                      }
                    >
                      {task.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {/* Upcoming Learning Targets */}
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Learning Targets</CardTitle>
              <CardDescription>Planned for tomorrow and beyond</CardDescription>
            </CardHeader>
            <CardContent>
              {upcoming.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  No future targets scheduled yet. Plan tomorrow tonight at 10:25 PM IST.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {upcoming.map((t) => (
                    <div
                      key={t.id}
                      className="text-xs border-l-2 border-blue-500 pl-3 py-0.5"
                    >
                      <div className="font-medium truncate">{t.title}</div>
                      <div className="text-zinc-500 dark:text-zinc-400">
                        {t.task_date} • {t.category}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Audit &amp; execution log</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/mentor">
                  <Bot className="h-4 w-4" />
                  AI Mentor
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Your planning, audit, roadmap, and project actions will appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {activities.map((act) => (
                    <div key={act.id} className="text-xs space-y-0.5">
                      <div className="font-medium text-zinc-800 dark:text-zinc-200">
                        {act.title}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {new Date(act.created_at).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
