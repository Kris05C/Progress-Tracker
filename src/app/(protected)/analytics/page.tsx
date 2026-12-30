"use client";

import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AnalyticsData {
  streak: { active: number; longest: number };
  totals: {
    dsaSolved: number;
    pythonPrograms: number;
    studyHours30d: number;
    milestonesCompleted: number;
    milestonesTotal: number;
    roadmapCompleted: number;
    roadmapTotal: number;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    completionPercentage: number;
    partialPercentage: number;
    studyHours: number;
    dsaSolved: number;
    pythonPrograms: number;
    plannedTasks: number;
    completedTasks: number;
  }>;
  weeklySeries: Array<{
    week: string;
    completionRate: number;
    planned: number;
    completed: number;
    hours: number;
  }>;
  categoryProgress: Array<{
    category: string;
    color: string;
    planned: number;
    completed: number;
    partial: number;
    rate: number;
  }>;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setData(json);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load analytics"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-72 bg-zinc-100 dark:bg-zinc-900 rounded-xl animate-pulse" />
          <div className="h-72 bg-zinc-100 dark:bg-zinc-900 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-400">
        {error || "Unable to load analytics."}
      </div>
    );
  }

  const last14 = data.dailySeries.slice(-14);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Analytics &amp; Performance
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Real PostgreSQL execution metrics over the last 30 days. Zero fabricated
          values.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Consistency Streak</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {data.streak.active}d
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500">
            Longest: {data.streak.longest}d
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Study Hours (30d)</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {data.totals.studyHours30d}h
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500">Logged in audits</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>DSA Problems (30d)</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {data.totals.dsaSolved}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500">C++ solved</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Python Programs (30d)</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {data.totals.pythonPrograms}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500">Independent scripts</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Milestones / Roadmap</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {data.totals.milestonesCompleted}/{data.totals.milestonesTotal}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500">
            Topics: {data.totals.roadmapCompleted}/{data.totals.roadmapTotal}
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Daily Task Completion % (Last 14 Days)</CardTitle>
            <CardDescription>Full completion vs partial completion</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={last14}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="label" fontSize={12} />
                <YAxis domain={[0, 100]} fontSize={12} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="completionPercentage"
                  name="Completed %"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.2}
                />
                <Area
                  type="monotone"
                  dataKey="partialPercentage"
                  name="Partial %"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.15}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Weekly Completion Graph</CardTitle>
            <CardDescription>4-week rolling planned vs completed tasks</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklySeries}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="week" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="planned" name="Planned" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Study Hours &amp; Activity (30 Days)</CardTitle>
            <CardDescription>Daily logged deep-work hours</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="label" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="studyHours"
                  name="Study Hours"
                  stroke="#8b5cf6"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>DSA Problems &amp; Python Programs (30 Days)</CardTitle>
            <CardDescription>Independent coding output over time</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last14}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="label" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="dsaSolved" name="C++ DSA Solved" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pythonPrograms" name="Python Programs" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Category-Wise Progress (Last 30 Days)</CardTitle>
            <CardDescription>Planned vs completed across all 7 categories</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categoryProgress} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis type="number" fontSize={12} />
                <YAxis type="category" dataKey="category" width={150} fontSize={12} />
                <Tooltip />
                <Bar dataKey="planned" name="Planned" fill="#94a3b8" radius={[0, 4, 4, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
