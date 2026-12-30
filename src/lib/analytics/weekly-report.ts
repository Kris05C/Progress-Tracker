import type { DailyTask, ProgressReport } from "@/types/database";

export interface WeeklyReportComputation {
  weekStartDate: string;
  weekEndDate: string;
  totalPlanned: number;
  totalCompleted: number;
  partialCompleted: number;
  missedTasks: number;
  completionPercentage: number;
  strongestArea: string;
  weakestArea: string;
  recurringProblems: string[];
  recommendedImprovements: string[];
  reportData: {
    categoryBreakdown: Array<{
      category: string;
      planned: number;
      completed: number;
      partial: number;
      missed: number;
      rate: number;
    }>;
    totalStudyMinutes: number;
    totalDsaSolved: number;
    totalPythonPrograms: number;
    auditedDays: number;
  };
}

export function computeWeeklyReport(params: {
  weekStartDate: string;
  weekEndDate: string;
  tasks: DailyTask[];
  reports: ProgressReport[];
}): WeeklyReportComputation {
  const { weekStartDate, weekEndDate, tasks, reports } = params;

  const totalPlanned = tasks.length;
  let totalCompleted = 0;
  let partialCompleted = 0;
  let missedTasks = 0;

  const catMap = new Map<
    string,
    { planned: number; completed: number; partial: number; missed: number }
  >();

  for (const t of tasks) {
    const entry = catMap.get(t.category) ?? {
      planned: 0,
      completed: 0,
      partial: 0,
      missed: 0,
    };
    entry.planned += 1;

    if (t.status === "completed") {
      totalCompleted += 1;
      entry.completed += 1;
    } else if (t.status === "partially_completed") {
      partialCompleted += 1;
      entry.partial += 1;
    } else {
      // 'not_completed' or 'planned' on a past/current week not marked done
      missedTasks += 1;
      entry.missed += 1;
    }
    catMap.set(t.category, entry);
  }

  const completionPercentage =
    totalPlanned > 0
      ? Number(((totalCompleted / totalPlanned) * 100).toFixed(2))
      : 0;

  const categoryBreakdown = Array.from(catMap.entries()).map(([category, v]) => ({
    category,
    ...v,
    rate: v.planned > 0 ? Number(((v.completed / v.planned) * 100).toFixed(1)) : 0,
  }));

  const sortedByRate = [...categoryBreakdown].sort((a, b) => b.rate - a.rate);
  const strongestArea =
    sortedByRate.length > 0 ? sortedByRate[0].category : "No tasks planned";
  const weakestArea =
    sortedByRate.length > 1
      ? sortedByRate[sortedByRate.length - 1].category
      : sortedByRate.length === 1 && sortedByRate[0].rate < 70
      ? sortedByRate[0].category
      : "No weak area flagged";

  const recurringProblems: string[] = [];
  for (const r of reports) {
    if (r.difficulties_faced.trim()) {
      recurringProblems.push(`${r.report_date}: ${r.difficulties_faced.trim()}`);
    }
    if (r.missed_commitments_reason.trim()) {
      recurringProblems.push(
        `${r.report_date} miss: ${r.missed_commitments_reason.trim()}`
      );
    }
  }

  const recommendedImprovements: string[] = [];
  if (totalPlanned === 0) {
    recommendedImprovements.push(
      "Set at least 2–3 concrete daily targets at 10:25 PM IST before sleeping."
    );
  } else if (completionPercentage < 50) {
    recommendedImprovements.push(
      `Completion rate is ${completionPercentage}%. Reduce daily planned tasks by 30% and finish high-priority DSA/AI tasks first.`
    );
  }
  if (partialCompleted > totalCompleted && partialCompleted > 0) {
    recommendedImprovements.push(
      "Too many tasks end up partially completed. Scope each task to a single verifiable code output."
    );
  }
  if (sortedByRate.length > 0 && sortedByRate[sortedByRate.length - 1].rate < 50) {
    recommendedImprovements.push(
      `Prioritize ${weakestArea} in your first deep-work block tomorrow morning.`
    );
  }
  if (reports.length < 4) {
    recommendedImprovements.push(
      `Only ${reports.length} morning audits submitted this week. Complete the 10:00 AM IST progress audit daily.`
    );
  }
  if (recommendedImprovements.length === 0) {
    recommendedImprovements.push(
      "Execution is steady. Raise problem difficulty in C++ DSA and ship one end-to-end AI Engineering milestone next week."
    );
  }

  const totalStudyMinutes = reports.reduce(
    (acc, r) => acc + (r.study_minutes || 0),
    0
  );
  const totalDsaSolved = reports.reduce(
    (acc, r) => acc + (r.dsa_problems_solved_count || 0),
    0
  );
  const totalPythonPrograms = reports.reduce(
    (acc, r) => acc + (r.python_programs_count || 0),
    0
  );

  return {
    weekStartDate,
    weekEndDate,
    totalPlanned,
    totalCompleted,
    partialCompleted,
    missedTasks,
    completionPercentage,
    strongestArea,
    weakestArea,
    recurringProblems: recurringProblems.slice(0, 8),
    recommendedImprovements,
    reportData: {
      categoryBreakdown,
      totalStudyMinutes,
      totalDsaSolved,
      totalPythonPrograms,
      auditedDays: reports.length,
    },
  };
}
