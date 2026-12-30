"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  CopyCheck,
  Pencil,
  Check,
  X,
  Sparkles,
  Clock,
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
  LEARNING_CATEGORIES,
  type DailyPlan,
  type DailyTask,
  type LearningCategoryName,
  type TaskPriority,
} from "@/types/database";
import { formatDuration } from "@/lib/utils";
import { shiftCalendarDate } from "@/lib/notifications/timezone";

export function PlannerClient({ initialDate }: { initialDate: string }) {
  const [planDate, setPlanDate] = useState(initialDate);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [commitmentNote, setCommitmentNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add task form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<LearningCategoryName>("C++ DSA");
  const [priority, setPriority] = useState<TaskPriority>("high");
  const [estimatedMinutes, setEstimatedMinutes] = useState(45);
  const [expectedOutcome, setExpectedOutcome] = useState("");
  const [description, setDescription] = useState("");

  // Edit task inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<LearningCategoryName>("C++ DSA");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editMinutes, setEditMinutes] = useState(45);
  const [editOutcome, setEditOutcome] = useState("");

  const loadPlan = useCallback(async (targetDate: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/planner?date=${targetDate}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load daily plan");
      setPlan(json.plan);
      setTasks(json.tasks || []);
      setCommitmentNote(json.plan?.commitment_note ?? "");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load plan");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlan(planDate);
  }, [planDate, loadPlan]);

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planDate,
          title: title.trim(),
          category,
          priority,
          estimatedMinutes: Number(estimatedMinutes) || 45,
          expectedOutcome: expectedOutcome.trim(),
          description: description.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add task");
      setTasks((prev) => [...prev, json.task]);
      setPlan(json.plan);
      setTitle("");
      setExpectedOutcome("");
      setDescription("");
      setStatusMsg("Task added and saved to PostgreSQL.");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add task");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddStarterPack() {
    const starterTasks: Array<{
      title: string;
      category: LearningCategoryName;
      priority: TaskPriority;
      estimatedMinutes: number;
      expectedOutcome: string;
    }> = [
      {
        title: "Revise arrays & solve two array problems in C++",
        category: "C++ DSA",
        priority: "high",
        estimatedMinutes: 75,
        expectedOutcome: "2 accepted solutions + time complexity notes",
      },
      {
        title: "Study Python functions & write 3 independent programs",
        category: "Python Programming",
        priority: "high",
        estimatedMinutes: 60,
        expectedOutcome: "3 standalone Python scripts pushed to GitHub",
      },
      {
        title: "Practise JavaScript DOM manipulation",
        category: "Web Development",
        priority: "medium",
        estimatedMinutes: 45,
        expectedOutcome: "Interactive DOM mini-component without tutorial copy",
      },
      {
        title: "Implement one feature in my CareerPilot / AI project",
        category: "Projects",
        priority: "high",
        estimatedMinutes: 60,
        expectedOutcome: "1 working feature tested and committed",
      },
    ];

    setSaving(true);
    setErrorMsg(null);
    try {
      for (const item of starterTasks) {
        const res = await fetch("/api/planner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planDate, ...item, description: "" }),
        });
        if (!res.ok) throw new Error("Failed to add starter tasks");
      }
      await loadPlan(planDate);
      setStatusMsg("Loaded structured engineering daily plan.");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error adding starter pack");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTask(id: string) {
    setErrorMsg(null);
    const res = await fetch(`/api/planner/tasks/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } else {
      setErrorMsg("Failed to delete task.");
    }
  }

  function startEdit(task: DailyTask) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditCategory(task.category);
    setEditPriority(task.priority);
    setEditMinutes(task.estimated_minutes);
    setEditOutcome(task.expected_outcome);
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/planner/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        category: editCategory,
        priority: editPriority,
        estimatedMinutes: Number(editMinutes) || 45,
        expectedOutcome: editOutcome,
      }),
    });
    const json = await res.json();
    if (res.ok && json.task) {
      setTasks((prev) => prev.map((t) => (t.id === id ? json.task : t)));
      setEditingId(null);
      setStatusMsg("Task updated.");
    } else {
      setErrorMsg(json.error || "Failed to update task.");
    }
  }

  async function moveTask(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= tasks.length) return;
    const reordered = [...tasks];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    setTasks(reordered);

    await fetch("/api/planner", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        planDate,
        orderedIds: reordered.map((t) => t.id),
      }),
    });
  }

  async function handleSavePlan() {
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/planner", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planDate, commitmentNote }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save plan");
      setPlan(json.plan);
      setStatusMsg(`Daily plan for ${planDate} saved to PostgreSQL.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleCarryOverToNextDay() {
    const nextDay = shiftCalendarDate(planDate, 1);
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/planner/carry-over", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromDate: planDate, toDate: nextDay }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Carry-over failed");
      setStatusMsg(
        `Copied ${json.copiedCount} incomplete task(s) into ${nextDay}.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Carry-over failed");
    } finally {
      setSaving(false);
    }
  }

  const totalMinutes = tasks.reduce((sum, t) => sum + t.estimated_minutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daily Learning Planner</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Lock in concrete C++ DSA, Python, Web Dev, and AI Engineering targets before
            sleep.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={planDate}
            onChange={(e) => setPlanDate(e.target.value)}
            className="w-40"
            aria-label="Select plan date"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleCarryOverToNextDay}
            disabled={saving || tasks.length === 0}
          >
            <CopyCheck className="h-4 w-4" />
            Copy Incomplete to Next Day
          </Button>
          <Button size="sm" onClick={handleSavePlan} disabled={saving}>
            <Save className="h-4 w-4" />
            Save Plan
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add Task Panel */}
        <Card className="lg:col-span-1 h-fit">
          <CardHeader>
            <CardTitle>Add Learning Target</CardTitle>
            <CardDescription>
              Define a measurable coding or engineering deliverable.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddTask} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="task-title">Task Title *</Label>
                <Input
                  id="task-title"
                  required
                  placeholder="e.g. Solve 2 sliding-window problems in C++"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="task-category">Category</Label>
                  <Select
                    id="task-category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as LearningCategoryName)
                    }
                  >
                    {LEARNING_CATEGORIES.map((c) => (
                      <option key={c.code} value={c.name}>
                        {c.code}. {c.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="task-priority">Priority</Label>
                  <Select
                    id="task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-duration">Estimated Duration (minutes)</Label>
                <Input
                  id="task-duration"
                  type="number"
                  min={5}
                  max={720}
                  value={estimatedMinutes}
                  onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-outcome">Expected Outcome</Label>
                <Input
                  id="task-outcome"
                  placeholder="e.g. Clean C++ code + Big-O notes"
                  value={expectedOutcome}
                  onChange={(e) => setExpectedOutcome(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-desc">Description / Notes</Label>
                <Textarea
                  id="task-desc"
                  rows={2}
                  placeholder="Specific sub-steps, constraints, or files to modify"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <Button type="submit" className="w-full" disabled={saving}>
                <Plus className="h-4 w-4" />
                Add Target
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Task List + Plan Commitment */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>
                  Plan for {planDate}{" "}
                  {plan?.status === "audited" && (
                    <Badge variant="success" className="ml-2">
                      Audited
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  {tasks.length} target(s) • Total planned time:{" "}
                  {formatDuration(totalMinutes)}
                </CardDescription>
              </div>
              {tasks.length === 0 && !loading && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleAddStarterPack}
                  disabled={saving}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Load Example Plan
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <div className="space-y-2">
                  <div className="h-16 rounded-lg bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
                  <div className="h-16 rounded-lg bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
                </div>
              ) : tasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center text-sm text-zinc-500">
                  No tasks planned for {planDate} yet. Add your first learning target
                  on the left.
                </div>
              ) : (
                tasks.map((task, idx) => (
                  <div
                    key={task.id}
                    className="rounded-lg border border-zinc-200/80 dark:border-zinc-800/80 p-4 space-y-2"
                  >
                    {editingId === task.id ? (
                      <div className="space-y-3">
                        <Input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Select
                            value={editCategory}
                            onChange={(e) =>
                              setEditCategory(e.target.value as LearningCategoryName)
                            }
                          >
                            {LEARNING_CATEGORIES.map((c) => (
                              <option key={c.code} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </Select>
                          <Select
                            value={editPriority}
                            onChange={(e) =>
                              setEditPriority(e.target.value as TaskPriority)
                            }
                          >
                            <option value="high">High</option>
                            <option value="medium">Medium</option>
                            <option value="low">Low</option>
                          </Select>
                          <Input
                            type="number"
                            value={editMinutes}
                            onChange={(e) => setEditMinutes(Number(e.target.value))}
                          />
                        </div>
                        <Input
                          placeholder="Expected outcome"
                          value={editOutcome}
                          onChange={(e) => setEditOutcome(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => saveEdit(task.id)}>
                            <Check className="h-3.5 w-3.5" />
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                          >
                            <X className="h-3.5 w-3.5" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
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
                          <div className="text-sm font-semibold">{task.title}</div>
                          {task.expected_outcome && (
                            <p className="text-xs text-zinc-600 dark:text-zinc-400">
                              Expected outcome: {task.expected_outcome}
                            </p>
                          )}
                          {task.description && (
                            <p className="text-xs text-zinc-500">{task.description}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => moveTask(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => moveTask(idx, 1)}
                            disabled={idx === tasks.length - 1}
                            aria-label="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => startEdit(task)}
                            aria-label="Edit task"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteTask(task.id)}
                            aria-label="Delete task"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}

              <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2">
                <Label htmlFor="commitment-note">Daily Commitment Summary</Label>
                <Textarea
                  id="commitment-note"
                  rows={2}
                  placeholder="Write your non-negotiable engineering commitment for this day..."
                  value={commitmentNote}
                  onChange={(e) => setCommitmentNote(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
