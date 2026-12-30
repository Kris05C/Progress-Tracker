import { describe, expect, it } from "vitest";
import {
  calculateProgressMetrics,
  calculateStreak,
  normalizeTaskAuditStatus,
} from "@/lib/progress/calculations";
import { computeWeeklyReport } from "@/lib/analytics/weekly-report";
import type { DailyTask, ProgressReport } from "@/types/database";

describe("Progress Audit Calculations & Weekly Aggregation", () => {
  it("prevents tutorial-only tasks from counting as full completion", () => {
    const normalized = normalizeTaskAuditStatus({
      taskId: "t1",
      status: "completed",
      codedIndependently: false,
      builtSomething: false,
      tutorialOnly: true,
    });
    expect(normalized).toBe("partially_completed");

    // When coded independently, completed status is preserved
    const coded = normalizeTaskAuditStatus({
      taskId: "t2",
      status: "completed",
      codedIndependently: true,
      builtSomething: false,
      tutorialOnly: true,
    });
    expect(coded).toBe("completed");
  });

  it("computes completion % and partial % accurately", () => {
    const metrics = calculateProgressMetrics([
      {
        taskId: "1",
        status: "completed",
        codedIndependently: true,
        builtSomething: false,
        tutorialOnly: false,
      },
      {
        taskId: "2",
        status: "completed",
        codedIndependently: false,
        builtSomething: false,
        tutorialOnly: true, // downgraded to partial!
      },
      {
        taskId: "3",
        status: "partially_completed",
        codedIndependently: true,
        builtSomething: false,
        tutorialOnly: false,
      },
      {
        taskId: "4",
        status: "not_completed",
        codedIndependently: false,
        builtSomething: false,
        tutorialOnly: false,
      },
    ]);

    expect(metrics.totalPlanned).toBe(4);
    expect(metrics.completedCount).toBe(1);
    expect(metrics.partialCount).toBe(2);
    expect(metrics.notCompletedCount).toBe(1);
    expect(metrics.completionPercentage).toBe(25);
    expect(metrics.partialPercentage).toBe(50);
  });

  it("calculates consecutive audit streaks accurately", () => {
    expect(
      calculateStreak(
        ["2026-12-30", "2026-12-29", "2026-12-28", "2026-12-26"],
        "2026-12-30",
        "2026-12-29"
      )
    ).toBe(3);

    expect(
      calculateStreak(["2026-12-27"], "2026-12-30", "2026-12-29")
    ).toBe(0);
  });

  it("computes weekly performance report metrics from real tasks & reports", () => {
    const tasks: DailyTask[] = [
      {
        id: "t1",
        plan_id: "p1",
        user_id: "u1",
        title: "Arrays",
        category: "C++ DSA",
        description: "",
        priority: "high",
        estimated_minutes: 60,
        expected_outcome: "",
        task_date: "2026-12-29",
        status: "completed",
        sort_order: 0,
        carried_over_from_task_id: null,
        created_at: "",
        updated_at: "",
      },
      {
        id: "t2",
        plan_id: "p1",
        user_id: "u1",
        title: "RAG",
        category: "AI/ML Engineering",
        description: "",
        priority: "high",
        estimated_minutes: 60,
        expected_outcome: "",
        task_date: "2026-12-29",
        status: "not_completed",
        sort_order: 1,
        carried_over_from_task_id: null,
        created_at: "",
        updated_at: "",
      },
    ];

    const reports: ProgressReport[] = [
      {
        id: "r1",
        user_id: "u1",
        report_date: "2026-12-29",
        plan_id: "p1",
        total_planned: 2,
        completed_count: 1,
        partial_count: 0,
        not_completed_count: 1,
        completion_percentage: 50,
        partial_percentage: 0,
        content_consumed_summary: "",
        concepts_understood_summary: "",
        code_written_summary: "",
        projects_built_summary: "",
        what_learned: "Two pointers",
        what_built: "",
        problem_solving_improved: "",
        difficulties_faced: "Vector DB setup error",
        missed_commitments_reason: "Started too late",
        tomorrow_improvements: "",
        dsa_problems_solved_count: 2,
        python_programs_count: 1,
        study_minutes: 120,
        submitted_at: "",
        created_at: "",
        updated_at: "",
      },
    ];

    const weekly = computeWeeklyReport({
      weekStartDate: "2026-12-24",
      weekEndDate: "2026-12-30",
      tasks,
      reports,
    });

    expect(weekly.totalPlanned).toBe(2);
    expect(weekly.totalCompleted).toBe(1);
    expect(weekly.missedTasks).toBe(1);
    expect(weekly.completionPercentage).toBe(50);
    expect(weekly.strongestArea).toBe("C++ DSA");
    expect(weekly.weakestArea).toBe("AI/ML Engineering");
    expect(weekly.reportData.totalDsaSolved).toBe(2);
  });
});
