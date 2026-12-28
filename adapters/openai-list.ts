// Standard parser: OpenAI-compatible /v1/models lists (D2 standard parser 1).
// Covers OpenRouter [85][134], Kilo [140], Agnes [133], Groq [79],
// Pollinations [135], NIM [86] - zero new code per vendor (D2 fact [148]).
// Pure: data in -> data out; no registration, no state writes (D2 contract).

import type { Adapter, ReasoningInfo } from "../lib/types.ts";

interface OpenAiModel {
  id: string;
  name?: string;
  object?: string;
  pricing?: { prompt?: string | number; completion?: string | number };
  isFree?: boolean;
  context_length?: number;
  contextLength?: number;
  max_completion_tokens?: number;
  supported_parameters?: string[];
  mayTrainOnYourPrompts?: boolean;
  per_user_rpm?: number;
  paid_only?: boolean;
  [k: string]: unknown;
}

const isZero = (v: unknown): boolean => {
  if (v === null || v === undefined) return false;
  if (typeof v === "string") {
    if (v === "") return false;
    return Number(v) === 0;
  }
  return v === 0;
};
const isSentinel = (v: unknown): boolean => v === "-1" || v === -1;

/** true when the model carries any non-zero price field (pollinations-style pricing objects too) */
function hasPricing(m: OpenAiModel): boolean {
  const p = m.pricing;
  if (!p || typeof p !== "object") return false;
  for (const v of Object.values(p)) {
    if (v === undefined || v === null) continue;
    const n = Number(v);
    if (!Number.isNaN(n) && n > 0) return true;
  }
  return false;
}

// OpenRouter/Kilo convention: -1 = dynamic router, EXCLUDE [85][134]
function hasSentinelPricing(m: OpenAiModel): boolean {
  const p = m.pricing;
  return !!p && (isSentinel(p.prompt) || isSentinel(p.completion));
}

function isFreeNative(profile: { freeSignals: string[] }, m: OpenAiModel): boolean {
  const signals = profile.freeSignals;
  if (signals.includes("price-zero")) {
    const p = m.pricing;
    if (p && isZero(p.prompt) && isZero(p.completion)) return true;
    // Infron-style flat price fields on the model object [137]
    if (isZero((m as Record<string, unknown>).min_prompt_price) &&
        isZero((m as Record<string, unknown>).min_completion_price)) return true;
  }
  for (const s of signals) {
    if (s.startsWith("suffix:") && m.id.endsWith(s.slice("suffix:".length))) return true;
    // OrcaRouter-style: built-in router models without pricing are free [150]
    if (s === "router-builtin") {
      const r = (m as Record<string, unknown>).router as Record<string, unknown> | undefined;
      const p = m.pricing;
      if (r && (r as { builtin?: unknown }).builtin === true && (!p || Object.keys(p).length === 0)) return true;
    }
    // OrcaRouter-style: pricing.request === "0" means free (e.g. deepseek-...-1214-free) [150]
    if (s === "request-zero") {
      const p = m.pricing;
      if (p && isZero(p.request)) return true;
    }
  }
  if (signals.includes("isFree") && m.isFree === true) return true;
  if (signals.includes("paid-only-false") && m.paid_only === false && !hasPricing(m)) return true;
  return false;
}

export const openaiList: Adapter = ({ profile, raw }) => {
  const data = Array.isArray(raw) ? raw : (raw as { data?: OpenAiModel[] } | null)?.data;
  if (!Array.isArray(data)) return [];
  // In static-table mode (Agnes [133], Groq [136]) the vendor model objects
  // carry NO pricing, so discovery returns all models and the engine's
  // tableIds cross-check decides what is free.
  const tableMode = profile.freeFilter?.mode === "static-table";
  const out: ReturnType<typeof openaiList> = [];
  for (const m of data) {
    if (!m || typeof m.id !== "string") continue;
    if (hasSentinelPricing(m)) continue; // router, not a free model [85]
    if (!tableMode && !isFreeNative(profile, m)) continue;
    const extra = (profile.catalog?.extra ?? {}) as Record<string, unknown>;
    const flags: Record<string, unknown> = {};
    // vendor-specific fields (Kilo [140]): surface, do not invent
    if (m.isFree !== undefined) flags.isFree = m.isFree;
    if (m.mayTrainOnYourPrompts !== undefined) flags.mayTrainOnYourPrompts = m.mayTrainOnYourPrompts;
    if (m.per_user_rpm !== undefined) flags.perUserRpm = m.per_user_rpm; // Pollinations [135]
    if (Array.isArray(m.supported_parameters)) flags.supportedParameters = m.supported_parameters;
    // trial-drift input (Agnes [133]): numeric price when not zero
    const p = m.pricing;
    if (p && !(isZero(p.prompt) && isZero(p.completion))) {
      flags.usdPerM = { prompt: p.prompt, completion: p.completion };
    }
    // static-table cross-check (Agnes trial [133], Groq [136]): when the
    // profile declares a freeFilter table, the engine passes confirmed ids
    // through extra.tableIds; anything else is excluded.
    const table = extra.tableIds as string[] | undefined;
    if (profile.freeFilter?.mode === "static-table" && Array.isArray(table) && table.length > 0) {
      if (!table.includes(m.id)) continue;
      flags.staticTable = true;
    }
    const raw = m as Record<string, unknown>;
    // reasoning_effort from the provider's parameter schema (OpenAI-compatible): low | medium | high.
    // If the provider declared support for the parameter but gave no concrete value,
    // we know the model can think — default to "medium".
    let reasoning: ReasoningInfo | undefined;
    const supportedParams = Array.isArray(m.supported_parameters) ? m.supported_parameters : [];
    if (supportedParams.includes("reasoning_effort")) {
      const effort = raw.reasoning_effort as string | undefined;
      if (effort === "low" || effort === "medium" || effort === "high") {
        reasoning = { level: effort, maxTokens: undefined, source: "reasoning_effort" };
      } else {
        reasoning = { level: "medium", maxTokens: undefined, source: "reasoning_effort" };
      }
    }
    // Kilo/OpenRouter-compatible: "reasoning" in supported_parameters means the model
    // supports configurable reasoning (enable_thinking), even without reasoning_effort.
    if (!reasoning && supportedParams.includes("reasoning")) {
      reasoning = { level: "medium", maxTokens: undefined, source: "supported_parameters" };
    }
    // supports_thinking / reasoning as a flag for the presence of reasoning (no level)
    const thinking = raw.supports_thinking ?? raw.reasoning;
    if (!reasoning && typeof thinking === "boolean") {
      reasoning = thinking
        ? { level: "medium", maxTokens: undefined, source: "supports_thinking" }
        : { level: "none", maxTokens: undefined, source: "supports_thinking" };
    }
    // OpenRouter reports max_completion_tokens under top_provider.max_completion_tokens
    // rather than as a top-level field. Fall back to it when the top-level field is absent.
    const topProvider = (m as Record<string, unknown>).top_provider as
      | { max_completion_tokens?: number }
      | undefined;
    const maxTokens =
      m.max_completion_tokens ??
      (typeof topProvider?.max_completion_tokens === "number"
        ? topProvider.max_completion_tokens
        : undefined);

    out.push({
      id: m.id,
      name: m.name ?? m.id,
      contextWindow: m.context_length ?? m.contextLength,
      maxTokens,
      reasoning,
      flags,
    });
  }
  return out;
};

export default openaiList;
