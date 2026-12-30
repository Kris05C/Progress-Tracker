import { shiftCalendarDate } from "./timezone";

export const PLANNER_NOTIFICATION_BODY =
  "Good evening! What are you planning to learn today? Set your targets for C++ DSA, Python, Web Development and AI Engineering. Don't go to sleep without setting your learning commitment.";

export const PROGRESS_AUDIT_NOTIFICATION_BODY =
  "Good morning! Time for your progress audit. What did you learn yesterday? Which targets did you complete? What did you actually code or build? Let's compare your results with yesterday's commitments.";

export function resolveNotificationPayload(
  scheduleType: "daily_planner" | "daily_progress_audit" | "custom",
  customTitle: string,
  customBody: string,
  customTargetUrl: string,
  localDate: string
): { title: string; body: string; targetUrl: string } {
  if (scheduleType === "daily_planner") {
    return {
      title: customTitle || "CareerPilot – Daily Learning Planner",
      body: customBody || PLANNER_NOTIFICATION_BODY,
      targetUrl: "/planner",
    };
  }

  if (scheduleType === "daily_progress_audit") {
    const yesterday = shiftCalendarDate(localDate, -1);
    return {
      title: customTitle || "CareerPilot – Daily Progress Audit",
      body: customBody || PROGRESS_AUDIT_NOTIFICATION_BODY,
      targetUrl: `/progress?date=${yesterday}`,
    };
  }

  return {
    title: customTitle || "CareerPilot Reminder",
    body: customBody,
    targetUrl: customTargetUrl || "/dashboard",
  };
}
