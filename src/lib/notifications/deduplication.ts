import type { NotificationChannel } from "@/types/database";

/**
 * Deterministic unique delivery key preventing duplicate notifications per user, schedule,
 * local calendar date, and delivery channel.
 */
export function buildDeliveryKey(
  userId: string,
  scheduleId: string,
  scheduledLocalDate: string,
  channel: NotificationChannel = "push"
): string {
  return `${userId}:${scheduleId}:${scheduledLocalDate}:${channel}`;
}
