// D2 custom adapter 3/3: global 429 observer (engine feature; attaches to
// any profile whose quotas include class "empirical-429" — Kilo [142]).
// Pure: (headers, body, keyed) -> one observation record. The engine stores
// it in quota-state.json (D10) and renders it in /live status (D7).
//
// Kilo conventions [142]:
// - HTTP 429, error_type "rate_limit_exceeded"
// - x-should-retry: false  -> NO retry, even with Retry-After (D8 hygiene)
// - anonymous responses add error.code "PROMOTION_MODEL_LIMIT_REACHED"
// - numeric free-model limits are UNPUBLISHED; the third-party
//   "200 req/hour/IP" figure must never be shipped as fact [142].

import type { QuotaState } from "../lib/types.ts";

export interface Observation429 {
  providerId: string;
  scope: "per-ip" | "per-account" | "unknown";
  observedAt: string;
  shouldRetry: boolean;
  code: string;
  errorType?: string;
}

export function observe429(
  providerId: string,
  headers: Record<string, string>,
  body: unknown,
  keyed: boolean,
  at: string = new Date().toISOString(),
): Observation429 {
  const b = (body ?? {}) as { error?: { type?: string; code?: string }; code?: string; message?: string };
  const code = b.error?.code ?? b.code ?? "rate_limit_exceeded";
  const errorType = b.error?.type;
  // C2: the anonymous 429 carries PROMOTION_MODEL_LIMIT_REACHED (per-IP
  // allowance); signed 429s use the shared per-account allowance [142].
  const scope = code === "PROMOTION_MODEL_LIMIT_REACHED" ? "per-ip" : keyed ? "per-account" : "unknown";
  return {
    providerId,
    scope,
    observedAt: at,
    // D8: x-should-retry false => never retry, even with Retry-After [142]
    shouldRetry: headers["x-should-retry"] !== "false",
    code,
    errorType,
  };
}

/** merge one observation into quota-state (display-only, D7/D9) */
export function mergeObservation(
  state: QuotaState,
  obs: Observation429,
): QuotaState {
  state.empirical429[obs.providerId] = {
    scope: obs.scope,
    observedAt: obs.observedAt,
    shouldRetry: obs.shouldRetry,
    code: obs.code,
  };
  return state;
}

export default observe429;
