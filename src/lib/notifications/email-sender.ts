import "server-only";
import { getServerEnv } from "@/lib/env";

export interface EmailSendResult {
  ok: boolean;
  statusCode: number | null;
  providerId: string | null;
  errorMessage: string | null;
}

export function isEmailConfigured(): boolean {
  return Boolean(getServerEnv().emailApiKey);
}

export async function sendFallbackEmail(params: {
  to: string;
  subject: string;
  text: string;
  actionUrl: string;
}): Promise<EmailSendResult> {
  const { emailApiKey, emailFrom, appBaseUrl } = getServerEnv();
  if (!emailApiKey) {
    return {
      ok: false,
      statusCode: null,
      providerId: null,
      errorMessage: "EMAIL_API_KEY not configured",
    };
  }

  const fullUrl = params.actionUrl.startsWith("http")
    ? params.actionUrl
    : `${appBaseUrl.replace(/\/$/, "")}${params.actionUrl}`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${emailApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [params.to],
        subject: params.subject,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
            <h2 style="margin: 0 0 12px; font-size: 18px;">${params.subject}</h2>
            <p style="line-height: 1.6; color: #334155;">${params.text}</p>
            <div style="margin-top: 20px;">
              <a href="${fullUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-weight: 500;">Open CareerPilot</a>
            </div>
            <p style="margin-top: 24px; font-size: 12px; color: #64748b;">Sent by CareerPilot – AI Career Accountability System</p>
          </div>
        `,
        text: `${params.text}\n\nOpen CareerPilot: ${fullUrl}`,
      }),
    });

    const json = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    return {
      ok: response.ok,
      statusCode: response.status,
      providerId: json.id ?? null,
      errorMessage: response.ok ? null : json.message ?? `HTTP ${response.status}`,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Email request failed";
    return {
      ok: false,
      statusCode: null,
      providerId: null,
      errorMessage: message,
    };
  }
}
