// D2 custom adapter 1/3: static-table (D2 adapter A).
// Shared by Agnes trial prices [133] (source = wiki pricing page, C3) and
// the Groq docs price table [136]. Input: Markdown table text (or JSON rows).
// Free = $0 in the profile's freeColumn. "ContactSales" / non-numeric cells
// are NOT free [136].
// Pure data in -> data out (D2 contract); trial-drift detection happens in
// the engine by diffing flags.usdPerM against the previous snapshot [133].

import type { Adapter, FreeModelHit, ReasoningInfo, ReasoningLevel } from "../lib/types.ts";
import { safeReasoningLevel } from "../lib/types.ts";

export interface ParsedTableRow {
  model: string;
  /** price per 1M tokens (USD) or null when non-numeric (ContactSales etc.) */
  usdPerM: number | null;
  /** reasoning level declared in the table, if any */
  reasoningLevel?: ReasoningLevel | undefined;
  raw: string;
}

/** lowercase + alnum-only, for fuzzy header matching */
function norm(s: string): string {
  return String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Minimal Markdown table parser: | a | b | c | rows.
 *  freeColumnName, when given, selects the price column by header name
 *  (exact or contains match, case-insensitive; e.g. "angel-user-trial"
 *  matches "Angel User Trial Price"). Falls back to column 1.
 *  reasoningColumnName, when given, selects the reasoning level column.
 */
export function parseMarkdownTable(
  text: string,
  freeColumnName?: string,
  reasoningColumnName?: string,
): ParsedTableRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().startsWith("|"));
  if (lines.length === 0) return [];
  // header = first row whose first cell looks like a model/name label
  let headerIdx = -1;
  let freeCol = 1; // default: second column
  let reasoningCol: number | undefined;
  for (let i = 0; i < lines.length; i++) {
    const cells = lines[i].split("|").slice(1, -1).map((c) => c.trim());
    if (/^(model|name|id)$/i.test(cells[0] ?? "")) {
      headerIdx = i;
      if (freeColumnName) {
        const want = norm(freeColumnName);
        let idx = cells.findIndex((c) => norm(c) === want);
        if (idx < 0) idx = cells.findIndex((c) => norm(c).includes(want) || want.includes(norm(c)));
        if (idx >= 0) freeCol = idx;
      }
      if (reasoningColumnName) {
        const want = norm(reasoningColumnName);
        let idx = cells.findIndex((c) => norm(c) === want);
        if (idx < 0) idx = cells.findIndex((c) => norm(c).includes(want) || want.includes(norm(c)));
        if (idx >= 0) reasoningCol = idx;
      }
      break;
    }
  }
  const rows: ParsedTableRow[] = [];
  for (let i = headerIdx < 0 ? 0 : headerIdx + 1; i < lines.length; i++) {
    const cells = lines[i]
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());
    if (cells.length < 2) continue;
    // separator row
    if (cells.every((c) => /^-+$/.test(c) || c === "")) continue;
    const model = cells[0];
    if (!model || /^(model|name|id)$/i.test(model)) continue;
    const raw = cells[freeCol] ?? "";
    let usd: number | null = null;
    const m = raw.replace(/,/g, "").match(/[\d.]+/);
    if (m && !/ContactSales/i.test(raw)) usd = Number.parseFloat(m[0]);
    let reasoningLevel: ReasoningLevel | undefined;
    if (reasoningCol !== undefined) {
      const reasoningRaw = cells[reasoningCol] ?? "";
      const level = safeReasoningLevel(reasoningRaw);
      if (level) reasoningLevel = level;
      else if (/\bthinking\b/i.test(reasoningRaw) && /\b(enabled|supported|available|yes|true)\b/i.test(reasoningRaw)) {
        reasoningLevel = undefined; // fact present, level unknown
      }
    }
    rows.push({ model, usdPerM: usd, reasoningLevel, raw });
  }
  return rows;
}

/** Very small HTML table -> Markdown-ish lines ("| c | c |").
 *  Lets the adapter ingest the Agnes wiki pricing page as-is (HTML tables). */
function htmlTableToLines(html: string): string[] {
  const tables = html.match(/<table[\s\S]*?<\/table>/gi) ?? [];
  const lines: string[] = [];
  for (const t of tables) {
    const rows = t.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
    for (const r of rows) {
      const cells = r.match(/<t[hd][\s\S]*?<\/t[hd]>/gi) ?? [];
      const textCells = cells.map((c) =>
        c.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim(),
      );
      lines.push("| " + textCells.join(" | ") + " |");
    }
  }
  return lines.join("\n");
}

export const staticTable: Adapter = ({ profile, raw }) => {
  const text =
    typeof raw === "string" ? raw : raw == null ? "" : JSON.stringify(raw);
  const source = /<table/i.test(text) ? htmlTableToLines(text) : text;
  const freeColumn = profile.freeFilter?.freeColumn ?? "angel-user-trial";
  const reasoningColumn = profile.freeFilter?.reasoningColumn;
  const rows = parseMarkdownTable(source, freeColumn, reasoningColumn);
  // Group rows by model; a model is free only when EVERY billing row is $0
  // in the trial column ("trial column $0 across all three billing items" [133]).
  const byModel = new Map<string, { ok: boolean; reasoningLevel?: ReasoningLevel | undefined }>();
  for (const row of rows) {
    let entry = byModel.get(row.model);
    if (!entry) {
      entry = { ok: true };
      byModel.set(row.model, entry);
    }
    if (row.usdPerM !== 0) entry.ok = false;
    // Prefer an explicitly declared reasoning level when present.
    if (row.reasoningLevel !== undefined) entry.reasoningLevel = row.reasoningLevel;
  }
  const hits: FreeModelHit[] = [];
  for (const [model, entry] of byModel) {
    if (!entry.ok) continue;
    let reasoning: ReasoningInfo | undefined;
    if (entry.reasoningLevel) {
      reasoning = { level: entry.reasoningLevel, maxTokens: undefined, source: "static-table" };
    }
    hits.push({
      id: model,
      name: `${model} (static table: ${freeColumn} $0)`,
      reasoning,
      flags: {
        staticTable: true,
        freeColumn,
        usdPerM: 0,
        trialPrice: profile.quotas.some((q) => q.class === "trial-drift"),
      },
    });
  }
  return hits;
};

export default staticTable;
