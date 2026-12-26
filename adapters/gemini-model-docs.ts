// D2 custom adapter 5/5: Google Gemini model documentation parser.
// Fetches model doc pages from docs.cloud.google.com/gemini/platform/models/
// and extracts:
//   - model id (from page title or model ID field)
//   - context window tokens (from "Context window" / "context length" table row)
//   - max output tokens (from "Maximum output" / "max output tokens" table row)
//
// Engine fetches the pages and passes them as raw.modelDocs; the API body
// (from generativelanguage.googleapis.com/v1beta/models) is passed as raw.apiBody.
// Pure data in -> data out (D2 contract).

import type { Adapter, FreeModelHit } from "../lib/types.ts";

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim();
}

/** Parse a numeric value like "1,048,576" or "1M" -> number or null. */
function parseTokens(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, "").replace(/\s+/g, " ");
  const m = cleaned.match(/^([\d.]+)\s*([KMG]?)$/i);
  if (!m) return null;
  const value = Number.parseFloat(m[1]);
  const suffix = (m[2] ?? "").toUpperCase();
  const multiplier = { "": 1, K: 1_000, M: 1_000_000, G: 1_000_000_000 }[suffix] ?? 1;
  return Number.isFinite(value) ? Math.floor(value * multiplier) : null;
}

/** Extract model ID from a Gemini doc page HTML.
 *  Looks for model ID in page headers or model ID fields like "gemini-2.5-pro". */
function extractModelId(html: string, url: string): string | null {
  const text = stripTags(html);
  // Try to find model ID in the page title or heading: "Gemini 2.5 Pro" -> gemini-2.5-pro
  const titleMatch = text.match(/Gemini\s+([\d.]+)\s*(Pro|Flash|Flash-Lite|Helium|Hydrogen|Neon|Carbon|Argon)/i);
  if (titleMatch) {
    const version = titleMatch[1];
    const variant = titleMatch[2].toLowerCase();
    return `gemini-${version}-${variant}`;
  }
  // Fallback: from URL path like /models/gemini-2.5-pro
  const urlMatch = url.match(/[/\\](gemini-[\d.]+-[a-z\-]+)([/\\?#]|$)/i);
  if (urlMatch) return urlMatch[1];
  return null;
}

/** Extract context window from a Gemini doc page HTML.
 *  Looks for table row "Context window" or "context length" with value like "1,048,576". */
function extractContextWindow(html: string): number | null {
  const text = stripTags(html);
  const patterns = [
    /Context\s+window[^\n]*?([\d,]+)\s*tokens?/i,
    /context\s+length[^\n]*?([\d,]+)\s*tokens?/i,
    /Context\s+window[^\n]*?([\d,]+)/i,
    /context\s+length[^\n]*?([\d,]+)/i,
    /1,048,576/i,
    /1M\b/i,
  ];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) {
      const parsed = parseTokens(m[1] ?? m[0]);
      if (parsed) return parsed;
    }
  }
  return null;
}

/** Extract max output tokens from a Gemini doc page HTML. */
function extractMaxOutput(html: string): number | null {
  const text = stripTags(html);
  const patterns = [
    /Maximum\s+output[^\n]*?([\d,]+)\s*tokens?/i,
    /max\s+output\s+tokens?[^\n]*?([\d,]+)/i,
    /Output\s+limit[^\n]*?([\d,]+)\s*tokens?/i,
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

export const geminiModelDocs: Adapter = ({ profile, raw }) => {
  const data = raw as {
    apiBody?: unknown;
    modelDocs?: Array<{ url: string; html: string }>;
  } | null;

  const modelDocs = data?.modelDocs ?? [];
  const hits: FreeModelHit[] = [];
  const seen = new Set<string>();

  for (const doc of modelDocs) {
    const html = doc.html;
    const modelId = extractModelId(html, doc.url);
    if (!modelId || seen.has(modelId)) continue;
    seen.add(modelId);

    const contextWindow = extractContextWindow(html);
    const maxTokens = extractMaxOutput(html);

    hits.push({
      id: modelId,
      name: modelId,
      contextWindow,
      maxTokens,
      flags: {
        geminiDocs: true,
        sourcePage: doc.url,
        ...(contextWindow !== undefined ? { contextWindowSource: "gemini-docs" } : {}),
        ...(maxTokens !== undefined ? { maxTokensSource: "gemini-docs" } : {}),
      },
    });
  }

  return hits;
};

export default geminiModelDocs;
