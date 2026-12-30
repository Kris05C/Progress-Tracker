/**
 * Persistent server-side minute-level scheduler worker.
 * Run with: npm run scheduler
 * Can run locally alongside `npm run dev` or as a persistent daemon on Railway/Fly.io/VPS.
 */
import "dotenv/config";

const APP_BASE_URL = process.env.APP_BASE_URL || "http://localhost:3000";
const SCHEDULER_SECRET = process.env.SCHEDULER_SECRET || "";
const INTERVAL_MS = 60_000;

async function tick() {
  const startedAt = new Date().toISOString();
  try {
    const res = await fetch(`${APP_BASE_URL.replace(/\/$/, "")}/api/scheduler/tick`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(SCHEDULER_SECRET ? { Authorization: `Bearer ${SCHEDULER_SECRET}` } : {}),
      },
      body: JSON.stringify({ source: "persistent-worker", startedAt }),
    });
    const text = await res.text();
    console.log(`[${startedAt}] Scheduler tick (${res.status}): ${text}`);
  } catch (err) {
    console.error(`[${startedAt}] Scheduler tick error:`, err);
  }
}

console.log(`CareerPilot Persistent Notification Worker started -> ${APP_BASE_URL}/api/scheduler/tick`);
void tick();
setInterval(() => {
  void tick();
}, INTERVAL_MS);
