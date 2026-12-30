"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bot, Send, Sparkles } from "lucide-react";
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
import type { AiMentorReview } from "@/types/database";

export default function MentorPage() {
  const [reviews, setReviews] = useState<AiMentorReview[]>([]);
  const [llmConfigured, setLlmConfigured] = useState(false);
  const [focusQuestion, setFocusQuestion] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/mentor");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load mentor reviews");
      setReviews(json.reviews ?? []);
      setLlmConfigured(Boolean(json.llmConfigured));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  async function handleRequestReview(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ focusQuestion }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate review");
      setReviews((prev) => [json.review, ...prev]);
      setFocusQuestion("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Mentor review failed");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Career Mentor</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Strict, practical engineering feedback grounded in your saved daily plans,
            morning audits, roadmap progress, and shipped projects.
          </p>
        </div>
        <Badge variant={llmConfigured ? "success" : "secondary"}>
          {llmConfigured
            ? "LLM API Connected"
            : "Deterministic Mode (Optional LLM_API_KEY not set)"}
        </Badge>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-400">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-blue-500" />
            Request Accountability Review
          </CardTitle>
          <CardDescription>
            Ask how to balance C++ DSA, Python, Full-Stack, and AI Engineering toward
            your internship / PPO target, or leave blank for a full execution audit.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRequestReview} className="flex flex-col sm:flex-row gap-3">
            <Input
              placeholder="e.g. Am I spending too much time on tutorials vs building AI projects?"
              value={focusQuestion}
              onChange={(e) => setFocusQuestion(e.target.value)}
            />
            <Button type="submit" disabled={generating} className="shrink-0">
              <Send className="h-4 w-4" />
              {generating ? "Analyzing..." : "Run Mentor Review"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {loading ? (
          <div className="h-32 rounded-xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
        ) : reviews.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center space-y-2">
              <Sparkles className="h-8 w-8 mx-auto text-zinc-400" />
              <div className="text-sm font-medium">No mentor reviews yet</div>
              <p className="text-xs text-zinc-500">
                Click Run Mentor Review above to evaluate your current execution data.
              </p>
            </CardContent>
          </Card>
        ) : (
          reviews.map((rev) => (
            <Card key={rev.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">{rev.prompt_focus}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{rev.model_used}</Badge>
                    <span className="text-xs text-zinc-500">
                      {new Date(rev.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-sm leading-relaxed whitespace-pre-line text-zinc-800 dark:text-zinc-200">
                  {rev.feedback}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
