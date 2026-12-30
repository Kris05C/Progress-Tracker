"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  ExternalLink,
  Github,
  Trash2,
  CheckSquare,
  Square,
  FolderGit2,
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
import type { Project, ProjectStatus } from "@/types/database";

const STATUS_OPTIONS: ProjectStatus[] = [
  "idea",
  "planning",
  "in_progress",
  "deployed",
  "completed",
  "paused",
];

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New Project Form
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [techStackInput, setTechStackInput] = useState("Next.js, Python, FastAPI, PostgreSQL");
  const [githubUrl, setGithubUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [startDate, setStartDate] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("in_progress");
  const [featuresImplemented, setFeaturesImplemented] = useState("");
  const [problemsEncountered, setProblemsEncountered] = useState("");
  const [futureImprovements, setFutureImprovements] = useState("");

  // Milestone input per project
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/projects");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load projects");
      setProjects(json.projects ?? []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error loading projects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setErrorMsg(null);
    const techStack = techStackInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        description: description.trim(),
        techStack,
        githubUrl: githubUrl.trim(),
        liveUrl: liveUrl.trim(),
        startDate: startDate || null,
        status,
        featuresImplemented: featuresImplemented.trim(),
        problemsEncountered: problemsEncountered.trim(),
        futureImprovements: futureImprovements.trim(),
      }),
    });

    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || "Failed to create project");
      return;
    }

    setProjects((prev) => [json.project, ...prev]);
    setName("");
    setDescription("");
    setGithubUrl("");
    setLiveUrl("");
    setFeaturesImplemented("");
    setProblemsEncountered("");
    setFutureImprovements("");
  }

  async function handleStatusChange(projectId: string, nextStatus: ProjectStatus) {
    const completionDate =
      nextStatus === "completed" || nextStatus === "deployed"
        ? new Date().toISOString().slice(0, 10)
        : undefined;

    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, completionDate }),
    });
    const json = await res.json();
    if (res.ok && json.project) {
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? json.project : p))
      );
    }
  }

  async function handleDeleteProject(projectId: string) {
    const res = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    }
  }

  async function handleAddMilestone(projectId: string) {
    const title = (milestoneInputs[projectId] ?? "").trim();
    if (!title) return;
    const res = await fetch(`/api/projects/${projectId}/milestones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (res.ok) {
      setMilestoneInputs((prev) => ({ ...prev, [projectId]: "" }));
      void loadProjects();
    }
  }

  async function handleToggleMilestone(
    projectId: string,
    milestoneId: string,
    current: boolean
  ) {
    const res = await fetch(`/api/projects/${projectId}/milestones`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ milestoneId, isCompleted: !current }),
    });
    if (res.ok) {
      void loadProjects();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Project Tracker</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Manage engineering &amp; AI projects from idea to production deployment with
          milestones, architecture hurdles, and live links.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Project Form */}
        <Card className="lg:col-span-1 h-fit">
          <CardHeader>
            <CardTitle>New Engineering Project</CardTitle>
            <CardDescription>
              Build portfolio proof for AI Engineering internships &amp; PPOs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateProject} className="space-y-3">
              <div className="space-y-1">
                <Label>Project Name *</Label>
                <Input
                  required
                  placeholder="e.g. RAG Codebase Assistant"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  rows={2}
                  placeholder="Problem solved and target user"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Technology Stack (comma-separated)</Label>
                <Input
                  value={techStackInput}
                  onChange={(e) => setTechStackInput(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Status</Label>
                  <Select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s.replace("_", " ")}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>GitHub URL</Label>
                <Input
                  placeholder="https://github.com/..."
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Live Deployment URL</Label>
                <Input
                  placeholder="https://..."
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Features Implemented</Label>
                <Textarea
                  rows={2}
                  value={featuresImplemented}
                  onChange={(e) => setFeaturesImplemented(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Problems Encountered</Label>
                <Textarea
                  rows={2}
                  value={problemsEncountered}
                  onChange={(e) => setProblemsEncountered(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Future Improvements</Label>
                <Textarea
                  rows={2}
                  value={futureImprovements}
                  onChange={(e) => setFutureImprovements(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" />
                Add Project
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Project Cards */}
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="h-32 rounded-xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
          ) : projects.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center space-y-2">
                <FolderGit2 className="h-8 w-8 mx-auto text-zinc-400" />
                <div className="text-sm font-medium">No projects tracked yet</div>
                <p className="text-xs text-zinc-500">
                  Add your first AI Engineering or Full-Stack project on the left.
                </p>
              </CardContent>
            </Card>
          ) : (
            projects.map((project) => {
              const milestones = project.project_milestones ?? [];
              const doneMs = milestones.filter((m) => m.is_completed).length;
              const pct =
                milestones.length > 0
                  ? Math.round((doneMs / milestones.length) * 100)
                  : 0;

              return (
                <Card key={project.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <CardTitle className="text-lg">{project.name}</CardTitle>
                        <CardDescription>{project.description}</CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Select
                          className="w-36 h-8 text-xs"
                          value={project.status}
                          onChange={(e) =>
                            handleStatusChange(
                              project.id,
                              e.target.value as ProjectStatus
                            )
                          }
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s.replace("_", " ")}
                            </option>
                          ))}
                        </Select>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteProject(project.id)}
                          aria-label="Delete project"
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {project.tech_stack.map((tech) => (
                        <Badge key={tech} variant="secondary">
                          {tech}
                        </Badge>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-4 pt-2 text-xs">
                      {project.github_url && (
                        <a
                          href={project.github_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <Github className="h-3.5 w-3.5" />
                          GitHub Repo
                        </a>
                      )}
                      {project.live_url && (
                        <a
                          href={project.live_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Live Deployment
                        </a>
                      )}
                      {project.start_date && (
                        <span className="text-zinc-500">
                          Started: {project.start_date}
                        </span>
                      )}
                      {project.completion_date && (
                        <span className="text-zinc-500">
                          Completed: {project.completion_date}
                        </span>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      {project.features_implemented && (
                        <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/60 p-3">
                          <div className="font-semibold mb-1">Features Built</div>
                          <p className="text-zinc-600 dark:text-zinc-400 whitespace-pre-line">
                            {project.features_implemented}
                          </p>
                        </div>
                      )}
                      {project.problems_encountered && (
                        <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/60 p-3">
                          <div className="font-semibold mb-1">Problems Encountered</div>
                          <p className="text-zinc-600 dark:text-zinc-400 whitespace-pre-line">
                            {project.problems_encountered}
                          </p>
                        </div>
                      )}
                      {project.future_improvements && (
                        <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/60 p-3">
                          <div className="font-semibold mb-1">Future Improvements</div>
                          <p className="text-zinc-600 dark:text-zinc-400 whitespace-pre-line">
                            {project.future_improvements}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Milestones */}
                    <div className="border-t border-zinc-200/80 dark:border-zinc-800/80 pt-3 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold">
                          Milestones ({doneMs}/{milestones.length})
                        </span>
                        <span className="font-mono text-zinc-500">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="space-y-1.5">
                        {milestones.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              handleToggleMilestone(project.id, m.id, m.is_completed)
                            }
                            className="flex items-center gap-2 text-xs text-left w-full py-1 hover:text-blue-600 cursor-pointer"
                          >
                            {m.is_completed ? (
                              <CheckSquare className="h-4 w-4 text-emerald-500 shrink-0" />
                            ) : (
                              <Square className="h-4 w-4 text-zinc-400 shrink-0" />
                            )}
                            <span
                              className={
                                m.is_completed
                                  ? "line-through text-zinc-400"
                                  : ""
                              }
                            >
                              {m.title}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="flex gap-2 pt-1">
                        <Input
                          className="h-8 text-xs"
                          placeholder="Add milestone (e.g. Deploy vector index & eval suite)"
                          value={milestoneInputs[project.id] ?? ""}
                          onChange={(e) =>
                            setMilestoneInputs((prev) => ({
                              ...prev,
                              [project.id]: e.target.value,
                            }))
                          }
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAddMilestone(project.id)}
                        >
                          Add
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
