import "server-only";
import { getServerEnv } from "@/lib/env";
import type {
  DailyTask,
  LearningTopic,
  Profile,
  ProgressReport,
  Project,
} from "@/types/database";

export interface MentorContext {
  profile: Profile;
  recentTasks: DailyTask[];
  recentReports: ProgressReport[];
  topics: LearningTopic[];
  projects: Project[];
  focusQuestion?: string;
}

export interface MentorOutput {
  feedback: string;
  modelUsed: string;
  contextSnapshot: Record<string, unknown>;
}

const SYSTEM_PROMPT = `You are CareerPilot AI Mentor — a strict, practical, execution-focused senior AI & Software Engineering mentor coaching a 3rd-year B.Tech/CS student targeting AI Engineering internships and Pre-Placement Offers (PPOs).

Rules:
- Be direct, practical, honest, and encouraging without fluff or hollow motivation.
- Reference exact numbers from the student's plans, audits, roadmap topics, and projects.
- Call out tutorial dependency whenever tasks are marked tutorial-only or concepts aren't backed by independent code/builds.
- Prioritize C++ DSA, Python, Full-Stack execution, and shipped AI Engineering projects.
- Provide concrete next actions for tomorrow.`;

export async function generateMentorReview(
  ctx: MentorContext
): Promise<MentorOutput> {
  const plannedCount = ctx.recentTasks.length;
  const completedCount = ctx.recentTasks.filter(
    (t) => t.status === "completed"
  ).length;
  const partialCount = ctx.recentTasks.filter(
    (t) => t.status === "partially_completed"
  ).length;
  const missedCount = ctx.recentTasks.filter(
    (t) => t.status === "not_completed"
  ).length;

  const avgCompletion =
    ctx.recentReports.length > 0
      ? Number(
          (
            ctx.recentReports.reduce(
              (acc, r) => acc + Number(r.completion_percentage || 0),
              0
            ) / ctx.recentReports.length
          ).toFixed(1)
        )
      : 0;

  const totalDsa = ctx.recentReports.reduce(
    (acc, r) => acc + (r.dsa_problems_solved_count || 0),
    0
  );
  const totalPython = ctx.recentReports.reduce(
    (acc, r) => acc + (r.python_programs_count || 0),
    0
  );

  const completedTopics = ctx.topics.filter(
    (t) => t.status === "completed" || t.status === "revised"
  ).length;
  const activeProjects = ctx.projects.filter(
    (p) => p.status === "in_progress" || p.status === "deployed" || p.status === "completed"
  ).length;

  const contextSnapshot = {
    activeStreak: ctx.profile.active_streak,
    plannedCount,
    completedCount,
    partialCount,
    missedCount,
    avgCompletion,
    totalDsa,
    totalPython,
    completedTopics,
    totalTopics: ctx.topics.length,
    activeProjects,
  };

  const { llmApiKey, llmApiBaseUrl, llmModel } = getServerEnv();

  if (llmApiKey) {
    try {
      const userPrompt = JSON.stringify({
        studentGoal: ctx.profile.target_role,
        focusQuestion: ctx.focusQuestion || "Full accountability review",
        statsLast14Days: contextSnapshot,
        recentTasks: ctx.recentTasks.slice(0, 25).map((t) => ({
          date: t.task_date,
          category: t.category,
          title: t.title,
          status: t.status,
          minutes: t.estimated_minutes,
        })),
        recentReports: ctx.recentReports.slice(0, 7).map((r) => ({
          date: r.report_date,
          completionPct: r.completion_percentage,
          whatLearned: r.what_learned,
          whatBuilt: r.what_built,
          difficulties: r.difficulties_faced,
          missedReason: r.missed_commitments_reason,
          codeWritten: r.code_written_summary,
          contentConsumed: r.content_consumed_summary,
        })),
        projects: ctx.projects.map((p) => ({
          name: p.name,
          status: p.status,
          stack: p.tech_stack,
          hasLiveUrl: Boolean(p.live_url),
        })),
      });

      const res = await fetch(`${llmApiBaseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${llmApiKey}`,
        },
        body: JSON.stringify({
          model: llmModel,
          temperature: 0.4,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) {
          return {
            feedback: content,
            modelUsed: llmModel,
            contextSnapshot,
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic engineering-mentor analysis
    }
  }

  // Deterministic strict engineering-mentor fallback (works 100% without LLM_API_KEY)
  const lines: string[] = [];

  if (plannedCount === 0) {
    lines.push(
      "You have zero recorded daily tasks in the recent window. Discipline starts at 10:25 PM IST: write down 3 concrete coding commitments before you sleep tonight."
    );
  } else {
    lines.push(
      `You planned ${plannedCount} tasks recently, completed ${completedCount}, partially finished ${partialCount}, and left ${missedCount} incomplete (${avgCompletion}% average report completion).`
    );
    if (completedCount < plannedCount * 0.6) {
      lines.push(
        "Your problem is not a lack of resources; your execution scope is exceeding your follow-through. Tomorrow, cut your task count to 3 high-impact items and finish them before opening any new tutorial."
      );
    } else {
      lines.push(
        "Your execution consistency is solid. Keep protecting your morning deep-work block and push harder on independent implementation."
      );
    }
  }

  if (totalDsa < 5) {
    lines.push(
      `C++ DSA output is low (${totalDsa} problems logged recently). Solve at least 2 problems daily without peeking at solutions for the first 25 minutes.`
    );
  }

  if (totalPython < 3) {
    lines.push(
      `Python independent programs logged: ${totalPython}. Write clean scripts from scratch (APIs, data pipelines, or OOP exercises) rather than passively watching lectures.`
    );
  }

  const deployedCount = ctx.projects.filter(
    (p) => p.status === "deployed" || p.status === "completed"
  ).length;
  if (deployedCount === 0) {
    lines.push(
      `You have ${ctx.projects.length} tracked project(s) and 0 deployed. For AI Engineering internships and PPOs, shipped URLs and clean GitHub repos matter far more than half-finished notebooks. Pick one project and deploy an MVP this week.`
    );
  }

  lines.push(
    `Roadmap progress: ${completedTopics}/${ctx.topics.length} topics completed/revised. Current audit streak: ${ctx.profile.active_streak} day(s).`
  );

  if (ctx.focusQuestion) {
    lines.push(
      `Regarding "${ctx.focusQuestion}": prioritize one C++ DSA block, one independent Python/AI build task, and log the exact diff in tomorrow's 10:00 AM audit.`
    );
  }

  return {
    feedback: lines.join("\n\n"),
    modelUsed: "deterministic-accountability-engine",
    contextSnapshot,
  };
}
