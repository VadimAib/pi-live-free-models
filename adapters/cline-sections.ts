// D2 custom adapter 2/3: cline-sections (Cline `recommended-models` parser [141]).
// Endpoint: GET https://api.cline.bot/api/v1/ai/cline/recommended-models
// (unauthenticated in practice). Four sections: recommended / free /
// clinePass / clineCloud. Only the `free` section (cline-free/* ids [141])
// is the free signal.
// Role of the profile is catalog-only (D5): the engine must NOT register
// these models as callable - free Cline usage is IDE/CLI-only [138][141].
// Pure data in -> data out.

import type { Adapter, FreeModelHit } from "../lib/types.ts";

interface ClineModelEntry {
  id?: string;
  modelId?: string;
  name?: string;
  [k: string]: unknown;
}

type ClineSections =
  | Record<string, ClineModelEntry[]>
  | Array<{ section?: string; models?: ClineModelEntry[] }>;

function asEntries(v: unknown): ClineModelEntry[] {
  if (Array.isArray(v)) return v as ClineModelEntry[];
  if (v && typeof v === "object") {
    const obj = v as Record<string, unknown>;
    if (Array.isArray(obj.models)) return obj.models as ClineModelEntry[];
  }
  return [];
}

export const clineSections: Adapter = ({ profile, raw }) => {
  const wanted = profile.freeFilter?.section ?? "free";
  const idPrefix = profile.freeFilter?.idPrefix;
  let sections: ClineSections | null = null;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const r = raw as Record<string, unknown>;
    if (Array.isArray(r.sections)) sections = r.sections as ClineSections;
    else if (r.sections && typeof r.sections === "object")
      sections = r.sections as ClineSections; // wrapper { sections: {...} }
    else sections = r as ClineSections; // already { free: [...], ... }
  } else if (Array.isArray(raw)) {
    sections = raw as ClineSections;
  }
  if (!sections) return [];
  const pool: ClineModelEntry[] = Array.isArray(sections)
    ? sections.find((s) => s.section === wanted)?.models ?? []
    : (sections[wanted] as unknown as ClineModelEntry[] | undefined) ?? [];
  const hits: FreeModelHit[] = [];
  for (const m of asEntries(pool)) {
    const id = m.id ?? m.modelId;
    if (!id) continue;
    if (idPrefix && !id.startsWith(idPrefix)) continue; // cline-free/* [141]
    hits.push({
      id,
      name: m.name ?? id,
      flags: { clineSection: wanted, catalogOnly: true },
    });
  }
  return hits;
};

export default clineSections;
