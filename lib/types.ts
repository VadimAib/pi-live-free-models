// pi-live-free-models — shared types
// Data-only: no Pi imports, no side effects (D2 contract).

export type QuotaClass =
  | "none"
  | "precondition"
  | "reset-daily"
  | "reset-rolling-24h"
  | "reset-hourly" // schema-only in v0 (D7)
  | "reset-monthly" // schema-only in v0 (D7)
  | "live-counter"
  | "empirical-429"
  | "response-headers"
  | "trial-drift";

export interface Credential {
  env?: string;
  authJson?: string;
  /** G0 lane: register without an apiKey and rely on `credential` (C4 [112]) */
  optional?: boolean;
}

export interface Catalog {
  adapter:
    | "openai-list"
    | "modelsdev-v2"
    | "static-table"
    | "cline-sections"
    | "groq-docs-table"
    | "agnes-model-docs"
    | "gemini-model-docs";
  // "b-channel" is engine-handled (syncBChannel), not an adapter file.
  /** Discovery endpoint; null when the B channel is the catalog itself */
  endpoint: string | null;
  auth: "none" | "bearer";
  query?: string;
  maxStalenessHours: number;
  /** client-side cap, req/min/IP (modelgrep: 60 [80]) */
  rateLimitRpm?: number;
  note?: string;
  extra?: Record<string, unknown>;
}

export interface Quota {
  class: QuotaClass;
  auth?: "none" | "bearer";
  endpoint?: string;
  fields?: string[];
  observed?: Record<string, unknown>;
  limit?: number;
  unit?: string;
  resetUtc?: string;
  recheck?: string;
  noRetryHeader?: string;
  errorCodes?: string[];
  note?: string;
}

export interface Precondition {
  type: "g2-balance" | "privacy-note" | "note";
  minBalanceUsd?: number;
  consumed?: boolean;
  field?: string;
  display: string;
  surface?: string;
}

export interface Profile {
  id: string;
  providerId: string;
  name: string;
  role: "register" | "catalog-only";
  tiers: ("G0" | "G1" | "G2")[];
  optIn?: boolean;
  c1Pending?: boolean;
  api?: string;
  baseUrl?: string;
  credential?: Credential;
  catalog: Catalog;
  freeFilter: {
    mode: "native" | "static-table" | "b-channel" | "section";
    endpoint?: string;
    /** parser for the static-table source (default "static-table") */
    tableAdapter?: string;
    tableColumns?: string[];
    freeColumn?: string;
    section?: string;
    idPrefix?: string;
  };
  freeSignals: string[];
  quotas: Quota[];
  preconditions?: Precondition[];
  stability?: { sunset?: string; drift?: string };
  source: string;
}

export interface AdapterInput {
  profile: Profile;
  /** parsed JSON / text body of the discovery request */
  raw: unknown;
}

/** The range of reasoning levels, confirmed directly by the provider. */
export type ReasoningLevel = "none" | "low" | "medium" | "high" | "max";

/** Checks that a string is a valid reasoning level. Does not trust unfamiliar values from HTML/API. */
export function safeReasoningLevel(v: unknown): ReasoningLevel | undefined {
  if (typeof v === "string") {
    const lv = v.toLowerCase();
    if (lv === "none" || lv === "low" || lv === "medium" || lv === "high" || lv === "max") return lv;
  }
  return undefined;
}

/** Model reasoning info — provider signals only, no guessing from model id. */
export interface ReasoningInfo {
  /** The reasoning level, if the provider stated it explicitly; otherwise absent/undefined. */
  level?: ReasoningLevel;
  /** Provider-declared thinking-token limit (when present in the API). */
  maxTokens?: number;
  /** Data source: the name of the provider response field, e.g. "reasoning_effort", "supports_thinking". */
  source: string;
}

export interface FreeModelHit {
  id: string;
  name?: string;
  input?: string[];
  /** output modalities, e.g. ["text"] | ["image"] | ["video"] | ["text","image"] */
  output?: string[];
  contextWindow?: number;
  maxTokens?: number;
  /** Provider-confirmed reasoning level; absent when the provider did not report it. */
  reasoning?: ReasoningInfo;
  flags?: Record<string, unknown>;
}

/** D2 adapter contract: pure data in -> pure data out */
export type Adapter = (input: AdapterInput) => FreeModelHit[];

export interface ProviderModelEntry {
  id: string;
  name: string;
  /** Provider-confirmed reasoning level; absent when the provider did not report it. */
  reasoning?: ReasoningInfo;
  input: string[];
  cost: { input: number; output: number; cacheRead: number; cacheWrite: number };
  /** Real context window reported by the provider API, or null when unknown. Never a hardcoded default. */
  contextWindow: number | null;
  /** Real max output tokens reported by the provider API, or null when unknown. Never a hardcoded default. */
  maxTokens: number | null;
  flags?: Record<string, unknown>;
}

export interface ChannelState {
  ok: boolean;
  models: number;
  at: string;
  error?: string;
}

export interface CatalogSnapshot {
  schemaVersion: number;
  fetchedAt: string;
  channels: Record<string, ChannelState>;
  providers: Record<string, ProviderModelEntry[]>;
}

export interface Overlay {
  schemaVersion: number;
  enabled: boolean;
  /** D15/D17: reveal non-chat models (image/video/audio/embedding/moderation/rerank-only) in /model (default false) */
  showImageVideoModels?: boolean;
  /** D16: hide models below this reasoning level in /model (undefined = no filter).
   *  Models with unknown reasoning level are NOT hidden by this filter (they are
   *  served as-is; the provider simply did not report a level). */
  reasoningMinLevel?: "low" | "medium" | "high" | "max";
  /** D17: hide models whose reported context window is below this threshold
   *  (undefined = no filter). Useful for coding agents that need long context. */
  minContextWindow?: number;
  providers?: Record<
    string,
    {
      enabled?: boolean;
      showQuotas?: boolean;
      pollOverrideHours?: number;
      /** Per-provider override of overlay.reasoningMinLevel */
      reasoningMinLevel?: "low" | "medium" | "high" | "max";
    }
  >;
}

export interface QuotaState {
  schemaVersion: number;
  lastSync: Record<string, string>;
  liveCounters: Record<string, Record<string, unknown>>;
  empirical429: Record<string, Record<string, unknown>>;
  trialDrift: Record<string, Record<string, unknown>>;
  lastHeaders: Record<string, Record<string, unknown>>;
}

export const SCHEMA_VERSION = 1;

export const DEFAULT_OVERLAY: Overlay = { schemaVersion: 1, enabled: true, showImageVideoModels: false };

export const DEFAULT_QUOTA_STATE: QuotaState = {
  schemaVersion: 1,
  lastSync: {},
  liveCounters: {},
  empirical429: {},
  trialDrift: {},
  lastHeaders: {},
};
