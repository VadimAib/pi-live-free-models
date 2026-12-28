// Standard parser: models.dev v2 catalog entries (D2 standard parser 2).
// OpenCode ships models.dev-shaped entries: free = cost.text.input.price == 0
// AND cost.text.output.price == 0, corroborated by "-free" in id/name.
// No hardcoded id exclusions — a zero price alone is not enough, some
// price:0 models bill from balance at request time (HTTP 402) [143][README].
// Pure data in -> data out.

import type { Adapter, FreeModelHit, ReasoningInfo } from "../lib/types.ts";
import { safeReasoningLevel } from "../lib/types.ts";

interface CostMap {
  [modality: string]: { [kind: string]: { price: number } };
}

interface ModelsDevModel {
  id: string;
  name?: string;
  cost?: CostMap;
  limit?: { context?: number; output?: number };
  [k: string]: unknown;
}

/** resolve a dotted path (e.g. "cost.text.input.price") against an entry */
function pathValue(root: unknown, path: string): unknown {
  let cur: unknown = root;
  for (const part of path.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

/** true when price field reads as zero (number 0 or string "0" / "0.0") */
function isZeroPrice(v: unknown): boolean {
  if (v === 0 || v === "0" || v === "0.0") return true;
  if (typeof v === "number" && Number.isFinite(v) && v === 0) return true;
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isFinite(n) && n === 0;
  }
  return false;
}

/** corroborating free signal from the model id/name (no hardcoded id list) */
function isFreeByName(m: ModelsDevModel): boolean {
  const id = m.id.toLowerCase();
  const name = (m.name ?? "").toLowerCase();
  return id.endsWith("-free") || id.includes("-free") || name.includes("free");
}

export const modelsDevV2: Adapter = ({ profile, raw }) => {
  const entries = Array.isArray(raw)
    ? raw
    : (raw as { models?: ModelsDevModel[]; data?: ModelsDevModel[] } | null)?.models ??
      (raw as { data?: ModelsDevModel[] } | null)?.data ??
      [];
  const freeCostPath =
    (profile.catalog?.extra?.freeCostPath as string | undefined) ??
    "cost.text.input.price";
  const hits: FreeModelHit[] = [];
  for (const m of entries as ModelsDevModel[]) {
    if (!m || typeof m.id !== "string") continue;
    const price = pathValue(m, freeCostPath);
    const outPrice = pathValue(m, freeCostPath.replace("input", "output"));
    // both input and output price must be zero [143]; unknown price => not free
    if (!isZeroPrice(price) || !isZeroPrice(outPrice)) continue;
    // corroborating name signal ("-free" / "free") — flag only, never a hard requirement,
    // since some free models (e.g. big-pickle, grok-code) lack it [143]
    const freeByName = isFreeByName(m);
    const flags: Record<string, unknown> = { modelsDev: true, price: 0, freeByName };

    // models-dev v2 entries may carry reasoning_effort / reasoning / thinking directly.
    const raw = m as Record<string, unknown>;
    let reasoning: ReasoningInfo | undefined;
    const effort = safeReasoningLevel(raw.reasoning_effort);
    if (effort) {
      reasoning = { level: effort, maxTokens: undefined, source: "reasoning_effort" };
    } else if (raw.reasoning_effort !== undefined) {
      // parameter declared but no concrete level -> model can think, default medium
      reasoning = { level: "medium", maxTokens: undefined, source: "reasoning_effort" };
    } else {
      const thinking = raw.reasoning ?? raw.thinking;
      if (typeof thinking === "boolean") {
        reasoning = thinking
          ? { level: "medium", maxTokens: undefined, source: "models-dev" }
          : { level: "none", maxTokens: undefined, source: "models-dev" };
      }
    }

    hits.push({
      id: m.id,
      name: m.name ?? m.id,
      contextWindow: m.limit?.context,
      maxTokens: m.limit?.output,
      reasoning,
      flags,
    });
  }
  return hits;
};

export default modelsDevV2;
