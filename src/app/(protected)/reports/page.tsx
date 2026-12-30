"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileSpreadsheet, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { WeeklyReport } from "@/types/database";

export default function WeeklyReportsPage() {
  const [reports, setReports] = useState<WeeklyReport[]>([]);
  const [weekStartDate, setWeekStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  });
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reports/weekly");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load reports");
      setReports(json.reports ?? []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load reports");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  async function handleGenerate() {
    setGenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/reports/weekly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStartDate }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate report");
      await loadReports();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Weekly Performance Reports
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Structured 7-day execution review computed from your PostgreSQL tasks and
            progress audits.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={weekStartDate}
            onChange={(e) => setWeekStartDate(e.target.value)}
            className="w-40"
            aria-label="Week start date"
          />
          <Button onClick={handleGenerate} disabled={generating}>
            <RefreshCw className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
            {generating ? "Generating..." : "Generate 7-Day Report"}
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="h-40 rounded-xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
      ) : reports.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <FileSpreadsheet className="h-8 w-8 mx-auto text-zinc-400" />
            <div className="text-sm font-medium">No weekly reports generated yet</div>
            <p className="text-xs text-zinc-500">
              Select a start date above and click Generate 7-Day Report to compute your
              weekly accountability summary.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => (
            <Card key={rep.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>
                      Week: {rep.week_start_date} → {rep.week_end_date}
                    </CardTitle>
                    <CardDescription>
                      Generated {new Date(rep.updated_at).toLocaleString()}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      Number(rep.completion_percentage) >= 75
                        ? "success"
                        : Number(rep.completion_percentage) >= 45
                        ? "warning"
                        : "danger"
                    }
                    className="text-sm px-3 py-1 font-mono"
                  >
                    {rep.completion_percentage}% Completed
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3">
                    <div className="text-xs text-zinc-500">1. Total Planned</div>
                    <div className="text-xl font-bold font-mono">{rep.total_planned}</div>
                  </div>
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3">
                    <div className="text-xs text-zinc-500">2. Total Completed</div>
                    <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                      {rep.total_completed}
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3">
                    <div className="text-xs text-zinc-500">3. Partially Completed</div>
                    <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400">
                      {rep.partial_completed}
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3">
                    <div className="text-xs text-zinc-500">4. Missed Tasks</div>
                    <div className="text-xl font-bold font-mono text-red-600 dark:text-red-400">
                      {rep.missed_tasks}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/60 p-3.5 space-y-1">
                    <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                      6. Strongest Learning Area
                    </div>
                    <div>{rep.strongest_area}</div>
                  </div>
                  <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/60 p-3.5 space-y-1">
                    <div className="font-semibold text-amber-700 dark:text-amber-400">
                      7. Weakest Learning Area
                    </div>
                    <div>{rep.weakest_area}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1.5">
                    <div className="font-semibold">8. Recurring Problems</div>
                    {rep.recurring_problems.length === 0 ? (
                      <p className="text-zinc-500">No recurring blockers logged.</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-400">
                        {rep.recurring_problems.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-semibold">9. Recommended Improvements</div>
                    <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-400">
                      {rep.recommended_improvements.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
