/**
 * Optional Trigger.dev v3/v4 compatible minute-level scheduled task definition.
 * Calls the secured Next.js /api/scheduler/tick endpoint every minute so
 * notifications run persistently even on serverless deployments.
 */
export const triggerScheduleConfig = {
  id: "careerpilot-notification-scheduler",
  cron: "* * * * *",
};

export async function runTriggerSchedulerTask() {
  const appBaseUrl = process.env.APP_BASE_URL;
  const schedulerSecret = process.env.SCHEDULER_SECRET;

  if (!appBaseUrl || !schedulerSecret) {
    throw new Error("APP_BASE_URL and SCHEDULER_SECRET must be set.");
  }

  const res = await fetch(`${appBaseUrl.replace(/\/$/, "")}/api/scheduler/tick`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${schedulerSecret}`,
    },
    body: JSON.stringify({
      source: "trigger-dev",
      triggeredAt: new Date().toISOString(),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Scheduler tick failed (${res.status}): ${errText}`);
  }

  return res.json();
}
