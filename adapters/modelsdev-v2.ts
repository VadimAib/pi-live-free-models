// Standard parser: models.dev v2 catalog entries (D2 standard parser 2).
// OpenCode ships models.dev-shaped entries: free = cost.text.input.price == 0
// (freeCostPath configurable) [143]. Pure data in -> data out.

import type { Adapter, FreeModelHit } from "../lib/types";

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

/** resolve "cost.text.input.price" against an entry */
function pathValue(root: unknown, path: string): unknown {
  let cur: unknown = root;
  for (const part of path.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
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
  const freeExclude =
    (profile.catalog?.extra?.freeExclude as string[] | undefined) ?? [];
  const hits: FreeModelHit[] = [];
  for (const m of entries as ModelsDevModel[]) {
    if (!m || typeof m.id !== "string") continue;
    if (freeExclude.includes(m.id)) continue; // explicitly excluded from free [143]
    const price = pathValue(m, freeCostPath);
    if (price !== 0 && price !== "0") continue; // only zero-price entries are free [143]
    const flags: Record<string, unknown> = { modelsDev: true, price: 0 };
    hits.push({
      id: m.id,
      name: m.name ?? m.id,
      contextWindow: m.limit?.context,
      maxTokens: m.limit?.output,
      flags,
    });
  }
  return hits;
};

export default modelsDevV2;
