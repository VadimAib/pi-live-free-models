// D2 custom adapter 4/4: Agnes model documentation page parser.
// Fetches individual model doc pages from wiki.agnes-ai.com and extracts:
//   - model id (from "Model" code block)
//   - context window tokens (from "Context window" / "Context length" row)
//   - max output tokens (from "Maximum output" / "Maximum output length" row)
//   - free status (from Angel User Trial Price = $0 on pricing table)
//
// Engine fetches the pages and passes them as raw.modelDocs; the API body
// (from /v1/models) is passed as raw.apiBody. Adapter is pure data in/out.

import type { Adapter, FreeModelHit, ReasoningInfo } from "../lib/types.ts";
import { safeReasoningLevel } from "../lib/types.ts";

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

/** Parse a numeric value like "512K", "1M", "65,536", "256K" -> number or null. */
function parseTokens(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, "");
  const m = cleaned.match(/^([\d.]+)\s*([KMG]?)$/i);
  if (!m) return null;
  const value = Number.parseFloat(m[1]);
  const suffix = (m[2] ?? "").toUpperCase();
  const multiplier = { "": 1, K: 1_000, M: 1_000_000, G: 1_000_000_000 }[suffix] ?? 1;
  return Number.isFinite(value) ? Math.floor(value * multiplier) : null;
}

/** Determine if a model is free based on pricing table rows.
 *  Free when "Angel User Trial Price" section exists and contains $0 prices. */
function isFreeFromPricing(html: string): boolean {
  const text = stripTags(html);
  // If ContactSales appears anywhere, model is not free
  if (/ContactSales/i.test(text)) return false;
  // Must have an "Angel User Trial Price" section
  if (!/Angel User Trial Price/i.test(text)) return false;
  // Within that section, at least one $0 price must appear
  return /\$0\b/.test(text);
}

/** Extract model ID from a doc page HTML.
 *  Looks for code block with model name like `agnes-3.0-flash`. */
function extractModelId(html: string): string | null {
  const text = stripTags(html);
  // Pattern: Model name in backticks, e.g. `agnes-3.0-flash`
  const m = text.match(/`([a-z0-9.\-]+)`/);
  if (m) return m[1];
  // Fallback: from URL slug
  return null;
}

/** Extract context window from a doc page HTML.
 *  Looks for table row "Context window" or "Context length" with value like "512K" or "1M". */
function extractContextWindow(html: string): number | null {
  const text = stripTags(html);
  // Match "Context window" or "Context length" followed by value (supports commas in numbers)
  const patterns = [
    /Context\s+window[^\n]*?([\d,]+[KMG]?)\s*tokens?/i,
    /Context\s+length[^\n]*?([\d,]+[KMG]?)\s*tokens?/i,
    /Context\s+window[^\n]*?([\d,]+[KMG]?)/i,
    /Context\s+length[^\n]*?([\d,]+[KMG]?)/i,
  ];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) {
      const parsed = parseTokens(m[1]);
      if (parsed) return parsed;
    }
  }
  return null;
}

/** Extract max output tokens from a doc page HTML. */
function extractMaxOutput(html: string): number | null {
  const text = stripTags(html);
  const patterns = [
    /Maximum\s+output[^\n]*?([\d,]+[KMG]?)\s*tokens?/i,
    /Maximum\s+output\s+length[^\n]*?([\d,]+[KMG]?)\s*tokens?/i,
    /Max\s+output[^\n]*?([\d,]+[KMG]?)\s*tokens?/i,
  ];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) {
      const parsed = parseTokens(m[1]);
      if (parsed) return parsed;
    }
  }
  return null;
}

/** Extract reasoning info from a doc page HTML.
 *  Only explicit provider statements: "reasoning ... low/medium/high/max" or
 *  "thinking enabled/supported". Never guesses from model id/name. */
function extractReasoning(html: string): ReasoningInfo | undefined {
  const text = stripTags(html);
  // Explicit level declaration, e.g. "reasoning effort: high" or "thinking mode: medium"
  const levelMatch = text.match(/\b(?:reasoning|thinking)\b[^\n]{0,100}?\b(low|medium|high|max)\b/i);
  if (levelMatch) {
    const level = safeReasoningLevel(levelMatch[1]);
    if (level) return { level, maxTokens: undefined, source: "agnes-docs" };
  }
  // Fact of thinking support without a declared level
  if (/\bthinking\b[^\n]{0,100}?(enabled|supported|available)/i.test(text)) {
    return { level: undefined, maxTokens: undefined, source: "agnes-docs" };
  }
  return undefined;
}

export { extractReasoning as extractAgnesReasoning };

export const agnesModelDocs: Adapter = ({ profile, raw }) => {
  const data = raw as {
    apiBody?: unknown;
    modelDocs?: Array<{ url: string; html: string }>;
  } | null;

  const modelDocs = data?.modelDocs ?? [];
  const hits: FreeModelHit[] = [];
  const seen = new Set<string>();

  for (const doc of modelDocs) {
    const html = doc.html;
    const modelId = extractModelId(html);
    if (!modelId || seen.has(modelId)) continue;
    seen.add(modelId);

    const contextWindow = extractContextWindow(html);
    const maxTokens = extractMaxOutput(html);
    const isFree = isFreeFromPricing(html);

    hits.push({
      id: modelId,
      name: modelId,
      contextWindow,
      maxTokens,
      reasoning: extractReasoning(html),
      flags: {
        agnesDocs: true,
        isFree,
        sourcePage: doc.url,
        ...(contextWindow !== undefined ? { contextWindowSource: "agnes-docs" } : {}),
        ...(maxTokens !== undefined ? { maxTokensSource: "agnes-docs" } : {}),
      },
    });
  }

  // Return only free models (Angel User Trial Price = $0)
  return hits.filter((h) => Boolean(h.flags?.isFree));
};

export default agnesModelDocs;
