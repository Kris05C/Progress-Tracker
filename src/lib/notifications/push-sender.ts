import "server-only";
import webpush from "web-push";
import { getServerEnv } from "@/lib/env";

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  deliveryId?: string;
  tag?: string;
}

export interface PushSendResult {
  ok: boolean;
  statusCode: number | null;
  responseBody: string | null;
  errorMessage: string | null;
}

let vapidConfigured = false;

export function isVapidConfigured(): boolean {
  const { vapidPublicKey, vapidPrivateKey, vapidSubject } = getServerEnv();
  return Boolean(vapidPublicKey && vapidPrivateKey && vapidSubject);
}

function ensureVapidConfigured() {
  if (vapidConfigured) return;
  const { vapidPublicKey, vapidPrivateKey, vapidSubject } = getServerEnv();
  if (!vapidPublicKey || !vapidPrivateKey) {
    throw new Error("VAPID keys are not configured.");
  }
  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  vapidConfigured = true;
}

export async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload
): Promise<PushSendResult> {
  if (!isVapidConfigured()) {
    return {
      ok: false,
      statusCode: null,
      responseBody: null,
      errorMessage: "VAPID keys not configured on server.",
    };
  }

  ensureVapidConfigured();

  try {
    const res = await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify(payload),
      {
        TTL: 60 * 60 * 6, // 6 hours
        urgency: "high",
      }
    );

    return {
      ok: res.statusCode >= 200 && res.statusCode < 300,
      statusCode: res.statusCode,
      responseBody: res.body ?? null,
      errorMessage: null,
    };
  } catch (err: unknown) {
    const pushErr = err as {
      statusCode?: number;
      body?: string;
      message?: string;
    };
    return {
      ok: false,
      statusCode: pushErr?.statusCode ?? null,
      responseBody: pushErr?.body ?? null,
      errorMessage: pushErr?.message ?? "Web Push delivery failed",
    };
  }
}
