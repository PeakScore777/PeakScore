/**
 * Classifies a failed Workers AI response so logs and the UI say what really
 * happened instead of one generic message. Codes come from Cloudflare's
 * Workers AI error table (developers.cloudflare.com/workers-ai/platform/errors).
 *
 * Only transient failures are retried, once. The daily free allocation (3036)
 * and the paid-plan gate (5035) are never retried and never routed elsewhere.
 */

export type CloudflareFailureKind =
  | "AUTH_FAILED"          // 401, 10000: token missing/invalid
  | "PERMISSION_DENIED"    // 403 (3023, 3041, 5016, 5018): token or account lacks access
  | "PAID_PLAN_REQUIRED"   // 5035: model needs Workers Paid (never enabled here)
  | "MODEL_NOT_FOUND"      // 5007, 3042, 404
  | "MODEL_DEPRECATED"     // 5028, 410: model retired
  | "CONTENT_REJECTED"     // 3030: the provider's content filter refused the prompt (reported for FLUX; not in Cloudflare's table)
  | "INVALID_REQUEST"      // 400, 3003, 5004, 413/3006
  | "QUOTA_EXCEEDED"       // 3036: daily free 10,000 neurons used up
  | "RATE_LIMITED"         // 429 without a capacity code
  | "CAPACITY_UNAVAILABLE" // 3040: out of capacity (temporary)
  | "TIMEOUT"              // 408, 3007, 3008, client timeout
  | "UPSTREAM_ERROR"       // 5xx
  | "CONNECTION_FAILED"    // network error before any response
  | "EMPTY_OUTPUT"         // success envelope with no usable result
  | "UNKNOWN";

export type CloudflareStage = "brief" | "text" | "image" | "transcription" | "embedding" | "budget" | "config";

const TRANSIENT = new Set<CloudflareFailureKind>(["CAPACITY_UNAVAILABLE", "RATE_LIMITED", "TIMEOUT", "UPSTREAM_ERROR", "CONNECTION_FAILED"]);

export function isTransientCloudflareFailure(kind: CloudflareFailureKind): boolean {
  return TRANSIENT.has(kind);
}

export function classifyCloudflareFailure(input: { status?: number; providerCode?: number; message?: string }): CloudflareFailureKind {
  const { status = 0, providerCode, message = "" } = input;
  switch (providerCode) {
    case 3030: return "CONTENT_REJECTED";
    case 3036: return "QUOTA_EXCEEDED";
    case 3040: return "CAPACITY_UNAVAILABLE";
    case 5035: return "PAID_PLAN_REQUIRED";
    case 5028: return "MODEL_DEPRECATED";
    case 5007: case 3042: return "MODEL_NOT_FOUND";
    case 3023: case 3041: case 5016: case 5018: return "PERMISSION_DENIED";
    case 10000: return "AUTH_FAILED";
    case 3003: case 5004: case 3006: case 3039: return "INVALID_REQUEST";
    case 3007: case 3008: return "TIMEOUT";
  }
  if (/daily free allocation|neurons/i.test(message) && status === 429) return "QUOTA_EXCEEDED";
  if (/workers paid|paid plan required|requires a paid plan/i.test(message) && status === 403) return "PAID_PLAN_REQUIRED";
  if (status === 401) return "AUTH_FAILED";
  if (status === 403) return "PERMISSION_DENIED";
  if (status === 404) return "MODEL_NOT_FOUND";
  if (status === 410) return "MODEL_DEPRECATED";
  if (status === 408) return "TIMEOUT";
  if (status === 429) return "RATE_LIMITED";
  if (status === 400 || status === 413 || status === 422) return "INVALID_REQUEST";
  if (status >= 500) return "UPSTREAM_ERROR";
  return "UNKNOWN";
}

/** Short id that ties a server log line to what the browser reports. Never derived from secrets. */
export function cloudflareCorrelationId(): string {
  return "cf-" + Math.random().toString(36).slice(2, 10);
}

/** Safe log fields: no token, no account id, no prompt, no student data. */
export function cloudflareLogFields(input: { stage: CloudflareStage; model?: string; status?: number; providerCode?: number; kind: CloudflareFailureKind; correlationId: string; attempt?: number }) {
  return {
    stage: input.stage,
    model: input.model,
    status: input.status,
    providerCode: input.providerCode,
    kind: input.kind,
    transient: isTransientCloudflareFailure(input.kind),
    correlationId: input.correlationId,
    attempt: input.attempt,
  };
}
