export interface RetryDecision {
  shouldRetry: boolean;
  permanentFailure: boolean;
  deactivateSubscription: boolean;
  nextStatus: "retrying" | "permanently_failed" | "failed";
  nextRetryAt: string | null;
}

const BACKOFF_MINUTES = [1, 5, 15, 30];

/**
 * Evaluates a Web Push or Email provider failure and returns a controlled backoff decision.
 * HTTP 404 and 410 indicate an expired or unsubscribed push endpoint and must deactivate
 * the subscription immediately without retrying.
 */
export function evaluateDeliveryFailure(
  statusCode: number | null | undefined,
  attemptCount: number,
  maxAttempts: number,
  now: Date = new Date()
): RetryDecision {
  if (statusCode === 404 || statusCode === 410) {
    return {
      shouldRetry: false,
      permanentFailure: true,
      deactivateSubscription: true,
      nextStatus: "permanently_failed",
      nextRetryAt: null,
    };
  }

  // Client configuration errors like 400/401/403 should not spin retries infinitely
  if (statusCode && statusCode >= 400 && statusCode < 500 && statusCode !== 429) {
    return {
      shouldRetry: false,
      permanentFailure: true,
      deactivateSubscription: false,
      nextStatus: "permanently_failed",
      nextRetryAt: null,
    };
  }

  if (attemptCount >= maxAttempts) {
    return {
      shouldRetry: false,
      permanentFailure: true,
      deactivateSubscription: false,
      nextStatus: "permanently_failed",
      nextRetryAt: null,
    };
  }

  const delayMinutes = BACKOFF_MINUTES[Math.min(attemptCount - 1, BACKOFF_MINUTES.length - 1)] ?? 15;
  const nextRetry = new Date(now.getTime() + delayMinutes * 60_000);

  return {
    shouldRetry: true,
    permanentFailure: false,
    deactivateSubscription: false,
    nextStatus: "retrying",
    nextRetryAt: nextRetry.toISOString(),
  };
}
