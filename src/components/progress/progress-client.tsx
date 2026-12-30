"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ClipboardCheck,
  AlertTriangle,
  Code2,
  Hammer,
  BookOpen,
  Lightbulb,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  calculateProgressMetrics,
  type AuditTaskStatus,
} from "@/lib/progress/calculations";
import type { DailyTask, ProgressReport, TaskReview } from "@/types/database";

interface TaskReviewDraft {
  taskId: string;
  status: AuditTaskStatus;
  understoodSummary: string;
  codedIndependently: boolean;
  builtSomething: boolean;
  builtDetails: string;
  difficulties: string;
  remainingIncomplete: string;
  tutorialOnly: boolean;
}

export function ProgressClient({ initialDate }: { initialDate: string }) {
  const [reportDate, setReportDate] = useState(initialDate);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [existingReport, setExistingReport] = useState<ProgressReport | null>(null);
  const [reviews, setReviews] = useState<Record<string, TaskReviewDraft>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Separate execution indicators
  const [contentConsumedSummary, setContentConsumedSummary] = useState("");
  const [conceptsUnderstoodSummary, setConceptsUnderstoodSummary] = useState("");
  const [codeWrittenSummary, setCodeWrittenSummary] = useState("");
  const [projectsBuiltSummary, setProjectsBuiltSummary] = useState("");

  // Reflection fields
  const [whatLearned, setWhatLearned] = useState("");
  const [whatBuilt, setWhatBuilt] = useState("");
  const [problemSolvingImproved, setProblemSolvingImproved] = useState("");
  const [difficultiesFaced, setDifficultiesFaced] = useState("");
  const [missedCommitmentsReason, setMissedCommitmentsReason] = useState("");
  const [tomorrowImprovements, setTomorrowImprovements] = useState("");

  // Quantitative counters
  const [dsaProblemsSolvedCount, setDsaProblemsSolvedCount] = useState(0);
  const [pythonProgramsCount, setPythonProgramsCount] = useState(0);
  const [studyMinutes, setStudyMinutes] = useState(0);

  const loadAuditData = useCallback(async (targetDate: string) => {
    setLoading(true);
    setErrorMsg(null);
    setSavedBanner(null);
    try {
      const res = await fetch(`/api/progress?date=${targetDate}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load audit data");

      const loadedTasks: DailyTask[] = json.tasks ?? [];
      const rep: ProgressReport | null = json.report ?? null;
      const loadedReviews: TaskReview[] = json.taskReviews ?? [];

      setTasks(loadedTasks);
      setExistingReport(rep);

      const reviewByTaskId = new Map(loadedReviews.map((r) => [r.task_id, r]));
      const draftMap: Record<string, TaskReviewDraft> = {};

      for (const task of loadedTasks) {
        const existing = reviewByTaskId.get(task.id);
        draftMap[task.id] = {
          taskId: task.id,
          status:
            (existing?.status as AuditTaskStatus) ??
            (task.status === "planned" ? "not_completed" : (task.status as AuditTaskStatus)),
          understoodSummary: existing?.understood_summary ?? "",
          codedIndependently: existing?.coded_independently ?? false,
          builtSomething: existing?.built_something ?? false,
          builtDetails: existing?.built_details ?? "",
          difficulties: existing?.difficulties ?? "",
          remainingIncomplete: existing?.remaining_incomplete ?? "",
          tutorialOnly: existing?.tutorial_only ?? false,
        };
      }
      setReviews(draftMap);

      setContentConsumedSummary(rep?.content_consumed_summary ?? "");
      setConceptsUnderstoodSummary(rep?.concepts_understood_summary ?? "");
      setCodeWrittenSummary(rep?.code_written_summary ?? "");
      setProjectsBuiltSummary(rep?.projects_built_summary ?? "");

      setWhatLearned(rep?.what_learned ?? "");
      setWhatBuilt(rep?.what_built ?? "");
      setProblemSolvingImproved(rep?.problem_solving_improved ?? "");
      setDifficultiesFaced(rep?.difficulties_faced ?? "");
      setMissedCommitmentsReason(rep?.missed_commitments_reason ?? "");
      setTomorrowImprovements(rep?.tomorrow_improvements ?? "");

      setDsaProblemsSolvedCount(rep?.dsa_problems_solved_count ?? 0);
      setPythonProgramsCount(rep?.python_programs_count ?? 0);
      setStudyMinutes(rep?.study_minutes ?? 0);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load audit");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAuditData(reportDate);
  }, [reportDate, loadAuditData]);

  function updateDraft(taskId: string, patch: Partial<TaskReviewDraft>) {
    setReviews((prev) => ({
      ...prev,
      [taskId]: {
        ...prev[taskId],
        ...patch,
      },
    }));
  }

  const liveMetrics = calculateProgressMetrics(
    tasks.map((t) => {
      const r = reviews[t.id];
      return {
        taskId: t.id,
        status: r?.status ?? "not_completed",
        codedIndependently: r?.codedIndependently ?? false,
        builtSomething: r?.builtSomething ?? false,
        tutorialOnly: r?.tutorialOnly ?? false,
      };
    })
  );

  async function handleSubmitAudit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSavedBanner(null);

    try {
      const res = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportDate,
          contentConsumedSummary,
          conceptsUnderstoodSummary,
          codeWrittenSummary,
          projectsBuiltSummary,
          whatLearned,
          whatBuilt,
          problemSolvingImproved,
          difficultiesFaced,
          missedCommitmentsReason,
          tomorrowImprovements,
          dsaProblemsSolvedCount: Number(dsaProblemsSolvedCount) || 0,
          pythonProgramsCount: Number(pythonProgramsCount) || 0,
          studyMinutes: Number(studyMinutes) || 0,
          taskReviews: Object.values(reviews),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to submit progress audit");

      setExistingReport(json.report);
      setSavedBanner(
        `Progress audit saved for ${reportDate}: ${json.metrics.completionPercentage}% completed, ${json.metrics.partialPercentage}% partial. Active streak: ${json.streak} day(s).`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit report");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmitAudit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Daily Progress Audit (10:00 AM Check-In)
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Compare your actual execution against planned targets. Watching tutorials
            alone does not count as independent completion.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={reportDate}
            onChange={(e) => setReportDate(e.target.value)}
            className="w-40"
            aria-label="Audit date"
          />
          <Button type="submit" disabled={submitting || loading}>
            <ClipboardCheck className="h-4 w-4" />
            {submitting ? "Saving..." : existingReport ? "Update Audit" : "Submit Audit"}
          </Button>
        </div>
      </div>

      {savedBanner && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedBanner}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Live Comparison Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completion %</CardDescription>
            <CardTitle className="text-2xl font-mono text-emerald-600 dark:text-emerald-400">
              {liveMetrics.completionPercentage}%
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500">
              {liveMetrics.completedCount} / {liveMetrics.totalPlanned} planned tasks
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Partial Completion %</CardDescription>
            <CardTitle className="text-2xl font-mono text-amber-600 dark:text-amber-400">
              {liveMetrics.partialPercentage}%
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500">
              {liveMetrics.partialCount} partial • {liveMetrics.notCompletedCount} missed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Independent Code</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {liveMetrics.independentCodeCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500">Tasks coded without tutorial hand-holding</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Built / Shipped</CardDescription>
            <CardTitle className="text-2xl font-mono">{liveMetrics.builtCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500">
              Tutorial-only flags: {liveMetrics.tutorialOnlyCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Per-Task Audit Cards */}
      <Card>
        <CardHeader>
          <CardTitle>Task-by-Task Commitment Audit ({reportDate})</CardTitle>
          <CardDescription>
            Answer all 6 accountability checks honestly for every planned target.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="h-24 rounded-lg bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
          ) : tasks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-sm text-zinc-500">
              No planned tasks found for {reportDate}. You can still log your reflection
              and output counters below.
            </div>
          ) : (
            tasks.map((task) => {
              const draft = reviews[task.id];
              if (!draft) return null;
              const tutorialDowngrade =
                draft.status === "completed" &&
                draft.tutorialOnly &&
                !draft.codedIndependently &&
                !draft.builtSomething;

              return (
                <div
                  key={task.id}
                  className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{task.category}</Badge>
                        <span className="text-sm font-semibold">{task.title}</span>
                      </div>
                      {task.expected_outcome && (
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Expected outcome: {task.expected_outcome}
                        </p>
                      )}
                    </div>
                    <div className="w-48">
                      <Select
                        value={draft.status}
                        onChange={(e) =>
                          updateDraft(task.id, {
                            status: e.target.value as AuditTaskStatus,
                          })
                        }
                        aria-label={`Completion status for ${task.title}`}
                      >
                        <option value="completed">Completed</option>
                        <option value="partially_completed">Partially completed</option>
                        <option value="not_completed">Not completed</option>
                      </Select>
                    </div>
                  </div>

                  {tutorialDowngrade && (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      Tutorial-only work without independent coding or building is
                      automatically counted as <strong>Partially completed</strong>.
                    </div>
                  )}

                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.codedIndependently}
                        onChange={(e) =>
                          updateDraft(task.id, { codedIndependently: e.target.checked })
                        }
                      />
                      3. Coded independently?
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.builtSomething}
                        onChange={(e) =>
                          updateDraft(task.id, { builtSomething: e.target.checked })
                        }
                      />
                      4. Built something?
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer text-amber-700 dark:text-amber-400">
                      <input
                        type="checkbox"
                        checked={draft.tutorialOnly}
                        onChange={(e) =>
                          updateDraft(task.id, { tutorialOnly: e.target.checked })
                        }
                      />
                      Watched tutorial only (no independent implementation)
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>2. What did you actually understand?</Label>
                      <Textarea
                        rows={2}
                        value={draft.understoodSummary}
                        onChange={(e) =>
                          updateDraft(task.id, { understoodSummary: e.target.value })
                        }
                        placeholder="Summarize the mental model or concept in your own words..."
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>4b. What did you build / implement?</Label>
                      <Textarea
                        rows={2}
                        value={draft.builtDetails}
                        onChange={(e) =>
                          updateDraft(task.id, { builtDetails: e.target.value })
                        }
                        placeholder="Functions, PRs, problems solved, scripts written..."
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>5. What difficulties did you face?</Label>
                      <Textarea
                        rows={2}
                        value={draft.difficulties}
                        onChange={(e) =>
                          updateDraft(task.id, { difficulties: e.target.value })
                        }
                        placeholder="Bugs, edge cases, time traps, distraction..."
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>6. What remains incomplete?</Label>
                      <Textarea
                        rows={2}
                        value={draft.remainingIncomplete}
                        onChange={(e) =>
                          updateDraft(task.id, { remainingIncomplete: e.target.value })
                        }
                        placeholder="Exact leftover work to carry forward..."
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Separate Execution Indicators */}
      <Card>
        <CardHeader>
          <CardTitle>Execution Reality Breakdown</CardTitle>
          <CardDescription>
            Keep passive consumption strictly separate from active engineering output.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-zinc-500" />
              Content Consumed (videos, docs, articles)
            </Label>
            <Textarea
              rows={2}
              value={contentConsumedSummary}
              onChange={(e) => setContentConsumedSummary(e.target.value)}
              placeholder="e.g. Read FastAPI dependency injection docs"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              Concepts Understood
            </Label>
            <Textarea
              rows={2}
              value={conceptsUnderstoodSummary}
              onChange={(e) => setConceptsUnderstoodSummary(e.target.value)}
              placeholder="e.g. Sliding window invariant and pointer shrinking condition"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5 text-blue-500" />
              Code Written Independently
            </Label>
            <Textarea
              rows={2}
              value={codeWrittenSummary}
              onChange={(e) => setCodeWrittenSummary(e.target.value)}
              placeholder="e.g. Implemented 2 C++ array solutions & 3 Python scripts without help"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Hammer className="h-3.5 w-3.5 text-emerald-500" />
              Projects / Features Built
            </Label>
            <Textarea
              rows={2}
              value={projectsBuiltSummary}
              onChange={(e) => setProjectsBuiltSummary(e.target.value)}
              placeholder="e.g. Built JWT login endpoint and tested with curl"
            />
          </div>

          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="dsa-count">C++ DSA Problems Solved</Label>
              <Input
                id="dsa-count"
                type="number"
                min={0}
                value={dsaProblemsSolvedCount}
                onChange={(e) => setDsaProblemsSolvedCount(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="python-count">Python Programs Completed</Label>
              <Input
                id="python-count"
                type="number"
                min={0}
                value={pythonProgramsCount}
                onChange={(e) => setPythonProgramsCount(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="study-mins">Focused Study Minutes</Label>
              <Input
                id="study-mins"
                type="number"
                min={0}
                value={studyMinutes}
                onChange={(e) => setStudyMinutes(Number(e.target.value))}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Structured Daily Reflection */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Reflection</CardTitle>
          <CardDescription>
            Honest diagnosis prevents repeated stagnation.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>What did I learn yesterday?</Label>
            <Textarea
              rows={3}
              value={whatLearned}
              onChange={(e) => setWhatLearned(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>What did I build?</Label>
            <Textarea
              rows={3}
              value={whatBuilt}
              onChange={(e) => setWhatBuilt(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>What problem-solving ability improved?</Label>
            <Textarea
              rows={3}
              value={problemSolvingImproved}
              onChange={(e) => setProblemSolvingImproved(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>What was difficult?</Label>
            <Textarea
              rows={3}
              value={difficultiesFaced}
              onChange={(e) => setDifficultiesFaced(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Why did I miss any commitments?</Label>
            <Textarea
              rows={3}
              value={missedCommitmentsReason}
              onChange={(e) => setMissedCommitmentsReason(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>What should I improve today?</Label>
            <Textarea
              rows={3}
              value={tomorrowImprovements}
              onChange={(e) => setTomorrowImprovements(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={submitting || loading}>
          <ClipboardCheck className="h-4 w-4" />
          {submitting ? "Saving Progress Report..." : "Save Daily Progress Report"}
        </Button>
      </div>
    </form>
  );
}
