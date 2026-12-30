export type AuditTaskStatus = "completed" | "partially_completed" | "not_completed";

export interface AuditTaskInput {
  taskId: string;
  status: AuditTaskStatus;
  codedIndependently: boolean;
  builtSomething: boolean;
  tutorialOnly: boolean;
}

export interface AuditMetrics {
  totalPlanned: number;
  completedCount: number;
  partialCount: number;
  notCompletedCount: number;
  completionPercentage: number;
  partialPercentage: number;
  independentCodeCount: number;
  builtCount: number;
  tutorialOnlyCount: number;
}

/**
 * Computes exact completion metrics for a morning progress audit.
 * Enforces the rule: watching a tutorial alone (tutorialOnly = true without
 * independent coding or building) cannot count as a fully completed execution task;
 * if marked completed while tutorialOnly is true and neither codedIndependently nor
 * builtSomething is checked, it is downgraded to partially_completed.
 */
export function normalizeTaskAuditStatus(input: AuditTaskInput): AuditTaskStatus {
  if (
    input.status === "completed" &&
    input.tutorialOnly &&
    !input.codedIndependently &&
    !input.builtSomething
  ) {
    return "partially_completed";
  }
  return input.status;
}

export function calculateProgressMetrics(items: AuditTaskInput[]): AuditMetrics {
  const totalPlanned = items.length;
  if (totalPlanned === 0) {
    return {
      totalPlanned: 0,
      completedCount: 0,
      partialCount: 0,
      notCompletedCount: 0,
      completionPercentage: 0,
      partialPercentage: 0,
      independentCodeCount: 0,
      builtCount: 0,
      tutorialOnlyCount: 0,
    };
  }

  let completedCount = 0;
  let partialCount = 0;
  let notCompletedCount = 0;
  let independentCodeCount = 0;
  let builtCount = 0;
  let tutorialOnlyCount = 0;

  for (const item of items) {
    const normalized = normalizeTaskAuditStatus(item);
    if (normalized === "completed") completedCount += 1;
    else if (normalized === "partially_completed") partialCount += 1;
    else notCompletedCount += 1;

    if (item.codedIndependently) independentCodeCount += 1;
    if (item.builtSomething) builtCount += 1;
    if (item.tutorialOnly) tutorialOnlyCount += 1;
  }

  const completionPercentage = Number(((completedCount / totalPlanned) * 100).toFixed(2));
  const partialPercentage = Number(((partialCount / totalPlanned) * 100).toFixed(2));

  return {
    totalPlanned,
    completedCount,
    partialCount,
    notCompletedCount,
    completionPercentage,
    partialPercentage,
    independentCodeCount,
    builtCount,
    tutorialOnlyCount,
  };
}

/**
 * Calculates consecutive audited days streak ending on today or yesterday.
 */
export function calculateStreak(
  reportDatesDesc: string[],
  todayLocalDate: string,
  yesterdayLocalDate: string
): number {
  if (reportDatesDesc.length === 0) return 0;

  const uniqueSorted = Array.from(new Set(reportDatesDesc)).sort((a, b) =>
    b.localeCompare(a)
  );

  const first = uniqueSorted[0];
  if (first !== todayLocalDate && first !== yesterdayLocalDate) {
    return 0;
  }

  let streak = 0;
  let expected = first;
  for (const dateStr of uniqueSorted) {
    if (dateStr === expected) {
      streak += 1;
      const [y, m, d] = expected.split("-").map(Number);
      const prev = new Date(Date.UTC(y, m - 1, d - 1, 12, 0, 0));
      expected = prev.toISOString().slice(0, 10);
    } else if (dateStr < expected) {
      break;
    }
  }

  return streak;
}
