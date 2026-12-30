"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, History, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { LearningTopic, TopicHistory, TopicStatus } from "@/types/database";

const TRACKS = [
  "DSA with C++",
  "Python",
  "Full-Stack Development",
  "AI Engineering",
  "Core CS",
];

const STATUS_OPTIONS: { value: TopicStatus; label: string }[] = [
  { value: "not_started", label: "Not Started" },
  { value: "learning", label: "Learning" },
  { value: "practising", label: "Practising" },
  { value: "completed", label: "Completed" },
  { value: "revised", label: "Revised" },
];

export default function GoalsPage() {
  const [topics, setTopics] = useState<LearningTopic[]>([]);
  const [history, setHistory] = useState<TopicHistory[]>([]);
  const [activeTrack, setActiveTrack] = useState<string>("DSA with C++");
  const [newTrack, setNewTrack] = useState<string>("DSA with C++");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadGoals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/goals");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load goals");
      setTopics(json.topics ?? []);
      setHistory(json.history ?? []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error loading roadmap");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGoals();
  }, [loadGoals]);

  async function handleStatusChange(topicId: string, status: TopicStatus) {
    const res = await fetch(`/api/goals/${topicId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (res.ok && json.topic) {
      setTopics((prev) => prev.map((t) => (t.id === topicId ? json.topic : t)));
      void loadGoals();
    }
  }

  async function handleNotesSave(topicId: string, notes: string) {
    const res = await fetch(`/api/goals/${topicId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes }),
    });
    const json = await res.json();
    if (res.ok && json.topic) {
      setTopics((prev) => prev.map((t) => (t.id === topicId ? json.topic : t)));
    }
  }

  async function handleAddTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setErrorMsg(null);
    const res = await fetch("/api/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trackName: newTrack,
        title: newTitle.trim(),
        description: newDesc.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || "Could not add topic");
      return;
    }
    setTopics((prev) => [...prev, json.topic]);
    setNewTitle("");
    setNewDesc("");
    setActiveTrack(newTrack);
  }

  async function handleDeleteCustom(topicId: string) {
    const res = await fetch(`/api/goals/${topicId}`, { method: "DELETE" });
    if (res.ok) {
      setTopics((prev) => prev.filter((t) => t.id !== topicId));
    }
  }

  const trackList = Array.from(
    new Set([...TRACKS, ...topics.map((t) => t.track_name)])
  );
  const trackTopics = topics.filter((t) => t.track_name === activeTrack);
  const topicById = new Map(topics.map((t) => [t.id, t]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Learning Goals &amp; Career Roadmap
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Track mastery manually across C++ DSA, Python, Full-Stack, AI Engineering,
          and Core CS. Topics never auto-complete from dates or videos.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Track Progress Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {trackList.map((track) => {
          const items = topics.filter((t) => t.track_name === track);
          const done = items.filter(
            (t) => t.status === "completed" || t.status === "revised"
          ).length;
          const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
          const isActive = activeTrack === track;

          return (
            <button
              key={track}
              type="button"
              onClick={() => setActiveTrack(track)}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                isActive
                  ? "border-blue-500 bg-blue-500/10"
                  : "border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/50 hover:bg-zinc-50 dark:hover:bg-zinc-900"
              }`}
            >
              <div className="text-xs font-semibold truncate">{track}</div>
              <div className="text-lg font-bold font-mono mt-1">{pct}%</div>
              <div className="text-[11px] text-zinc-500">
                {done} / {items.length} mastered
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Track Topics */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{activeTrack}</CardTitle>
            <CardDescription>
              Update status only after practising and implementing independently.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="h-24 rounded-lg bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
            ) : trackTopics.length === 0 ? (
              <p className="text-sm text-zinc-500">No topics in this track yet.</p>
            ) : (
              trackTopics.map((topic) => (
                <div
                  key={topic.id}
                  className="rounded-lg border border-zinc-200/80 dark:border-zinc-800/80 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {(topic.status === "completed" || topic.status === "revised") && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      )}
                      <span className="text-sm font-semibold">{topic.title}</span>
                      {topic.is_custom && <Badge variant="outline">Custom</Badge>}
                    </div>

                    <div className="flex items-center gap-2">
                      <Select
                        className="w-36 h-8 text-xs"
                        value={topic.status}
                        onChange={(e) =>
                          handleStatusChange(topic.id, e.target.value as TopicStatus)
                        }
                        aria-label={`Status for ${topic.title}`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </Select>
                      {topic.is_custom && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteCustom(topic.id)}
                          aria-label="Delete custom topic"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 text-[11px] text-zinc-500">
                    {topic.completed_at && (
                      <span>
                        Completed:{" "}
                        {new Date(topic.completed_at).toLocaleDateString()}
                      </span>
                    )}
                    {topic.last_revised_at && (
                      <span>
                        Last revised:{" "}
                        {new Date(topic.last_revised_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  <Input
                    className="h-8 text-xs"
                    placeholder="Add implementation notes, solved problems, or repo links..."
                    defaultValue={topic.notes}
                    onBlur={(e) => {
                      if (e.target.value !== topic.notes) {
                        void handleNotesSave(topic.id, e.target.value);
                      }
                    }}
                  />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Add Custom Topic + Learning History */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Add Custom Topic</CardTitle>
              <CardDescription>
                Extend any track with specialized interview or AI topics.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddTopic} className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Track</Label>
                  <Select
                    value={newTrack}
                    onChange={(e) => setNewTrack(e.target.value)}
                  >
                    {trackList.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Topic Title</Label>
                  <Input
                    required
                    placeholder="e.g. LangGraph Multi-Agent Orchestration"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Description (optional)</Label>
                  <Input
                    placeholder="Key skills or benchmark"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full">
                  <Plus className="h-4 w-4" />
                  Add Topic
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4" />
                Learning History
              </CardTitle>
              <CardDescription>Recent roadmap status transitions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 max-h-80 overflow-y-auto">
              {history.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Status updates will be recorded here with timestamps.
                </p>
              ) : (
                history.map((h) => {
                  const topic = topicById.get(h.topic_id);
                  return (
                    <div key={h.id} className="text-xs border-b border-zinc-100 dark:border-zinc-800 pb-2">
                      <div className="font-medium">
                        {topic ? `${topic.track_name} • ${topic.title}` : "Topic"}
                      </div>
                      <div className="text-zinc-500">
                        {h.previous_status ?? "new"} →{" "}
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">
                          {h.new_status}
                        </span>{" "}
                        • {new Date(h.changed_at).toLocaleDateString()}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
