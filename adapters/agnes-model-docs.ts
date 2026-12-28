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
 *  Anchors on the "Model" label/card so the first stray backtick-quoted
 *  token on the page (nav, code examples, HTML tag names) is not mistaken
 *  for the model id. The Agnes wiki renders the id as plain text after
 *  <code>-tag stripping (e.g. "Model agnes-3.0-flash"), so the primary
 *  signal is the id right after the "Model" label, not backticks.
 *  A model id must contain at least one dot or dash (e.g.
 *  agnes-3.0-flash) so generic words like "type"/"with" are skipped.
 */
function extractModelId(html: string): string | null {
  const text = stripTags(html);
  // Primary: "Model" label immediately followed by the model id, e.g.
  // "Model agnes-3.0-flash API endpoints ..." (<code> backticks already stripped).
  const m = text.match(/(?:^|\s)model\b[\s:]*([a-z0-9]+(?:[.\-][a-z0-9]+)+)/i);
  if (m) return m[1].toLowerCase();
  // Fallback: first backtick-quoted token that looks like a model id
  // (contains a dot or dash), e.g. `agnes-3.0-flash`.
  for (const mm of text.matchAll(/`([a-z0-9.\-]+)`/g)) {
    const cand = mm[1].toLowerCase();
    if (/[.\-]/.test(cand)) return cand;
  }
  return null;
}

/** Extract context window from a doc page HTML.
 *  Looks for table row "Context window" or "Context length" with value like "512K" or "1M". */
function extractContextWindow(html: string): number | null {
  const text = stripTags(html);
  // Match "Context window" / "Context length" immediately followed by the value
  // (e.g. "Context window 512K"). Only spaces/colons allowed between the label
  // and the value so we never skip past "512K" to a later "65,536 tokens".
  const patterns = [
    /Context\s+window[\s:]*([\d,]+[KMG]?)/i,
    /Context\s+length[\s:]*([\d,]+[KMG]?)/i,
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
    /Maximum\s+output[\s:]*([\d,]+[KMG]?)/i,
    /Maximum\s+output\s+length[\s:]*([\d,]+[KMG]?)/i,
    /Max\s+output[\s:]*([\d,]+[KMG]?)/i,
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
 *  "thinking enabled/supported". Never guesses from model id/name.
 *  When thinking is confirmed without a specific level, defaults to "medium". */
function extractReasoning(html: string): ReasoningInfo | undefined {
  const text = stripTags(html);
  // Explicit level declaration, e.g. "reasoning effort: high" or "thinking mode: medium"
  const levelMatch = text.match(/\b(?:reasoning|thinking)\b[^\n]{0,100}?\b(low|medium|high|max)\b/i);
  if (levelMatch) {
    const level = safeReasoningLevel(levelMatch[1]);
    if (level) return { level, maxTokens: undefined, source: "agnes-docs" };
  }
  // Fact of thinking support without a declared level -> default medium
  if (/\bthinking\b[^\n]{0,100}?(enabled|supported|available)/i.test(text)) {
    return { level: "medium", maxTokens: undefined, source: "agnes-docs" };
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
