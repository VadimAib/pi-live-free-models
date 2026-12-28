// D2 custom adapter 3/3: Groq docs HTML table parser.
// Endpoint: GET https://console.groq.com/docs/models
// Parses the HTML model tables (Production Models + Preview Models) and extracts:
//   - model id (column 0)
//   - context window tokens (column 4: "CONTEXT WINDOW (TOKENS)")
//   - max completion tokens (column 5: "MAX COMPLETION TOKENS")
//   - price per 1M tokens (column 2: "PRICE PER 1M TOKENS") for free detection
//
// Pure data in -> data out (D2 contract). No side effects.

import type { Adapter, FreeModelHit, ReasoningInfo } from "../lib/types.ts";
import { safeReasoningLevel } from "../lib/types.ts";

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

/** Parse a numeric value like "131,072" or "-" -> null when not a number. */
function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim();
  const m = cleaned.match(/^[\d.]+$/);
  if (!m) return null;
  const n = Number.parseFloat(m[0]);
  return Number.isFinite(n) ? n : null;
}

/** Determine if a model is free based on its price cell.
 *  Free when price is "0", "$0", "-", empty, or contains "free".
 */
function isFreePrice(raw: string): boolean {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === "" || cleaned === "-" || cleaned === "0" || cleaned === "$0") return true;
  if (cleaned.includes("free")) return true;
  // "ContactSales" or any actual price -> not free
  return false;
}

/** Extract reasoning level from a table cell.
 *  Accepts explicit values like "low", "medium", "high", "max" or "none".
 *  Returns "medium" when the cell confirms thinking support without a specific level. */
function extractReasoningFromCell(raw: string): ReasoningInfo | undefined {
  const cleaned = stripTags(raw).trim();
  if (!cleaned) return undefined;
  const level = safeReasoningLevel(cleaned);
  if (level) return { level, maxTokens: undefined, source: "groq-docs-table" };
  // Cells like "thinking: enabled" without a numeric level
  if (/thinking\b/i.test(cleaned) && /\b(enabled|supported|available|yes|true)\b/i.test(cleaned)) {
    return { level: "medium", maxTokens: undefined, source: "groq-docs-table" };
  }
  return undefined;
}

export { extractReasoningFromCell as extractGroqReasoningFromCell };

export const groqDocsTable: Adapter = ({ profile, raw }) => {
  const html = typeof raw === "string" ? raw : "";
  const tables = html.match(/<table[\s\S]*?<\/table>/gi) ?? [];
  const hits: FreeModelHit[] = [];
  const seen = new Set<string>();

  for (const table of tables) {
    const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
    if (rows.length < 2) continue;

    // Parse header row to find column indices by header text
    const headerCells = rows[0].match(/<t[hd][\s\S]*?<\/t[hd]>/gi) ?? [];
    const headers = headerCells.map((c) => stripTags(c).toLowerCase());

    const modelCol = headers.findIndex(
      (h) => h.includes("model id") || h === "model"
    );
    const contextCol = headers.findIndex((h) => h.includes("context window"));
    const maxTokensCol = headers.findIndex((h) =>
      h.includes("max completion")
    );
    const priceCol = headers.findIndex(
      (h) => h.includes("price per 1m") || h.includes("price")
    );
    const reasoningCol = headers.findIndex(
      (h) => h.includes("reasoning") || h.includes("thinking")
    );

    if (modelCol < 0) continue;

    for (let i = 1; i < rows.length; i++) {
      const cells = rows[i].match(/<t[hd][\s\S]*?<\/t[hd]>/gi) ?? [];
      if (cells.length <= modelCol) continue;

      // Skip separator rows (---)
      if (
        cells.every(
          (c) => /^-+$/.test(stripTags(c)) || stripTags(c) === ""
        )
      )
        continue;

      const modelRaw = stripTags(cells[modelCol]);
      if (!modelRaw || /^(model|name|id)$/i.test(modelRaw)) continue;

      // Extract clean model id: the cell may contain markdown-like [name](url) or raw text
      const modelId = modelRaw.replace(/\[[^\]]*\]\([^)]*\)/, "").trim();
      if (!modelId || seen.has(modelId)) continue;
      seen.add(modelId);

      const contextWindow =
        contextCol >= 0 && cells[contextCol]
          ? parseNumber(stripTags(cells[contextCol]))
          : null;
      const maxTokens =
        maxTokensCol >= 0 && cells[maxTokensCol]
          ? parseNumber(stripTags(cells[maxTokensCol]))
          : null;
      const priceRaw =
        priceCol >= 0 && cells[priceCol]
          ? stripTags(cells[priceCol])
          : "";

      const free = isFreePrice(priceRaw);

      const reasoningRaw =
        reasoningCol >= 0 && cells[reasoningCol]
          ? cells[reasoningCol]
          : "";
      const reasoning = extractReasoningFromCell(reasoningRaw);

      hits.push({
        id: modelId,
        name: modelId,
        contextWindow,
        maxTokens,
        reasoning,
        flags: {
          groqDocs: true,
          isFree: free,
          priceRaw,
          sourceTable: "groq-docs-table",
        },
      });
    }
  }

  // Return only free models (price = 0 / "-" / free), matching the profile's
  // freeFilter intent. Non-free models (ContactSales, paid) are excluded.
  return hits.filter((h) => Boolean(h.flags?.isFree));
};

export default groqDocsTable;
