// pi-live-free-models — reasoning tests.
// Run with: node --test lib/reasoning.test.ts
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { safeReasoningLevel, type ReasoningInfo, type ReasoningLevel } from "./types.ts";
import { Engine } from "./engine.ts";
import { toProviderModel } from "./engine.ts";
import agnesModelDocs from "../adapters/agnes-model-docs.ts";
import { extractAgnesReasoning } from "../adapters/agnes-model-docs.ts";
import { extractGeminiReasoning, collectThinkingFromApiBody } from "../adapters/gemini-model-docs.ts";
import { extractGroqReasoningFromCell } from "../adapters/groq-docs-table.ts";

// ---------------------------------------------------------------- safeReasoningLevel

describe("safeReasoningLevel", () => {
  it("accepts all five valid levels", () => {
    assert.strictEqual(safeReasoningLevel("none"), "none");
    assert.strictEqual(safeReasoningLevel("low"), "low");
    assert.strictEqual(safeReasoningLevel("medium"), "medium");
    assert.strictEqual(safeReasoningLevel("high"), "high");
    assert.strictEqual(safeReasoningLevel("max"), "max");
  });

  it("is case-insensitive", () => {
    assert.strictEqual(safeReasoningLevel("LOW"), "low");
    assert.strictEqual(safeReasoningLevel("High"), "high");
    assert.strictEqual(safeReasoningLevel("MAX"), "max");
  });

  it("rejects unknown values", () => {
    assert.strictEqual(safeReasoningLevel("ultra"), undefined);
    assert.strictEqual(safeReasoningLevel("turbo"), undefined);
    assert.strictEqual(safeReasoningLevel("123"), undefined);
    assert.strictEqual(safeReasoningLevel(""), undefined);
    assert.strictEqual(safeReasoningLevel(undefined), undefined);
    assert.strictEqual(safeReasoningLevel(null), undefined);
    assert.strictEqual(safeReasoningLevel(123), undefined);
    assert.strictEqual(safeReasoningLevel({}), undefined);
  });
});

// ---------------------------------------------------------------- toProviderModel

describe("toProviderModel reasoning passthrough", () => {
  const profile = {
    id: "test-provider",
    providerId: "free-test",
    name: "Test",
    tiers: ["G0"] as const,
    role: "register" as const,
    catalog: {
      adapter: "openai-list",
      endpoint: "https://example.com/v1/models",
      auth: "none" as const,
      maxStalenessHours: 24,
    },
    freeFilter: { mode: "native" },
    freeSignals: [],
    quotas: [],
    source: "test",
  } as never;

  it("passes through ReasoningInfo unchanged", () => {
    const reasoning: ReasoningInfo = { level: "high", source: "reasoning_effort" };
    const entry = toProviderModel(
      { id: "m1", name: "M1", reasoning },
      profile
    );
    assert.deepStrictEqual(entry.reasoning, reasoning);
  });

  it("omits reasoning when not provided", () => {
    const entry = toProviderModel({ id: "m2", name: "M2" }, profile);
    assert.strictEqual(entry.reasoning, undefined);
  });

  it("never defaults to false", () => {
    const entry = toProviderModel({ id: "m3", name: "M3" }, profile);
    assert.strictEqual(entry.reasoning, undefined);
    assert.ok(!("reasoning" in entry && entry.reasoning === false));
  });
});

// ---------------------------------------------------------------- toProviderModel maxTokens fallback

describe("toProviderModel maxTokens fallback", () => {
  const baseProfile = {
    id: "test-provider",
    providerId: "free-test",
    name: "Test",
    tiers: ["G0"] as const,
    role: "register" as const,
    catalog: {
      adapter: "openai-list",
      endpoint: "https://example.com/v1/models",
      auth: "none" as const,
      maxStalenessHours: 24,
    },
    freeFilter: { mode: "native" },
    freeSignals: [],
    quotas: [],
    source: "test",
  } as never;

  it("uses provider maxTokens when positive", () => {
    const entry = toProviderModel({ id: "m1", name: "M1", maxTokens: 32768 }, baseProfile);
    assert.strictEqual(entry.maxTokens, 32768);
    assert.strictEqual(entry.flags?.maxTokensEstimated, undefined);
  });

  it("maxTokens=0 falls back to 32768 (not zero)", () => {
    const entry = toProviderModel({ id: "m2", name: "M2", maxTokens: 0 }, baseProfile);
    assert.strictEqual(entry.maxTokens, 32768);
    assert.strictEqual(entry.flags?.maxTokensEstimated, true);
  });

  it("maxTokens=undefined falls back to 32768", () => {
    const entry = toProviderModel({ id: "m3", name: "M3" }, baseProfile);
    assert.strictEqual(entry.maxTokens, 32768);
    assert.strictEqual(entry.flags?.maxTokensEstimated, true);
  });

  it("manual override wins when provider is silent (undefined)", () => {
    const clineProfile = {
      ...baseProfile,
      providerId: "free-cline",
    } as never;
    const entry = toProviderModel(
      { id: "cline-free/nemotron-3.5-super-vl", name: "Nemotron" },
      clineProfile
    );
    assert.strictEqual(entry.maxTokens, 4096);
    assert.strictEqual(entry.flags?.maxTokensEstimated, true);
  });

  it("provider positive value wins over manual override", () => {
    const clineProfile = {
      ...baseProfile,
      providerId: "free-cline",
    } as never;
    const entry = toProviderModel(
      { id: "cline-free/nemotron-3.5-super-vl", name: "Nemotron", maxTokens: 16384 },
      clineProfile
    );
    assert.strictEqual(entry.maxTokens, 16384);
    assert.strictEqual(entry.flags?.maxTokensEstimated, undefined);
  });

  it("manual override wins when provider maxTokens=0", () => {
    const clineProfile = {
      ...baseProfile,
      providerId: "free-cline",
    } as never;
    const entry = toProviderModel(
      { id: "cline-free/nemotron-3.5-super-vl", name: "Nemotron", maxTokens: 0 },
      clineProfile
    );
    assert.strictEqual(entry.maxTokens, 4096);
    assert.strictEqual(entry.flags?.maxTokensEstimated, true);
  });
});

// ---------------------------------------------------------------- extractAgnesReasoning

describe("extractAgnesReasoning (from HTML docs)", () => {
  it("extracts level from 'reasoning effort: high'", () => {
    const html = `<table><tr><td>Reasoning effort</td><td>high</td></tr></table>`;
    const r = extractAgnesReasoning(html);
    assert.deepStrictEqual(r, { level: "high", maxTokens: undefined, source: "agnes-docs" });
  });

  it("extracts level from 'thinking mode: medium'", () => {
    const html = `<p>Thinking mode: medium</p>`;
    const r = extractAgnesReasoning(html);
    assert.deepStrictEqual(r, { level: "medium", maxTokens: undefined, source: "agnes-docs" });
  });

  it("returns medium level when only 'thinking enabled' is present", () => {
    const html = `<p>Thinking enabled</p>`;
    const r = extractAgnesReasoning(html);
    assert.deepStrictEqual(r, { level: "medium", maxTokens: undefined, source: "agnes-docs" });
  });

  it("returns undefined when no reasoning info", () => {
    const html = `<p>Context window: 128k</p>`;
    assert.strictEqual(extractAgnesReasoning(html), undefined);
  });
});

// ---------------------------------------------------------------- extractGeminiReasoning

describe("extractGeminiReasoning (from HTML docs)", () => {
  it("extracts level from 'reasoning effort: max'", () => {
    const html = `<table><tr><td>Reasoning</td><td>max</td></tr></table>`;
    const r = extractGeminiReasoning(html);
    assert.deepStrictEqual(r, { level: "max", maxTokens: undefined, source: "gemini-docs" });
  });

  it("returns medium level when only 'thinking supported' is present", () => {
    const html = `<p>Thinking supported</p>`;
    const r = extractGeminiReasoning(html);
    assert.deepStrictEqual(r, { level: "medium", maxTokens: undefined, source: "gemini-docs" });
  });

  it("returns undefined when no reasoning info", () => {
    assert.strictEqual(extractGeminiReasoning("<p>Context window: 1M</p>"), undefined);
  });
});

// ---------------------------------------------------------------- collectThinkingFromApiBody

describe("collectThinkingFromApiBody (Gemini API)", () => {
  it("collects models with thinking: true", () => {
    const body = {
      models: [
        { name: "models/gemini-2.5-pro", thinking: true },
        { name: "models/gemini-2.5-flash", thinking: false },
        { name: "models/gemini-1.5-pro", thinking: true },
        { name: "models/gemini-1.5-flash" },
      ],
    };
    const ids = collectThinkingFromApiBody(body);
    assert.ok(ids.has("gemini-2.5-pro"));
    assert.ok(ids.has("gemini-1.5-pro"));
    assert.strictEqual(ids.size, 2);
  });

  it("returns empty set when no models", () => {
    assert.strictEqual(collectThinkingFromApiBody({}).size, 0);
    assert.strictEqual(collectThinkingFromApiBody(null).size, 0);
  });
});

// ---------------------------------------------------------------- extractGroqReasoningFromCell

describe("extractGroqReasoningFromCell (Groq docs table cell)", () => {
  it("extracts level from cell value", () => {
    const r = extractGroqReasoningFromCell("high");
    assert.deepStrictEqual(r, { level: "high", maxTokens: undefined, source: "groq-docs-table" });
  });

  it("returns undefined for empty cell", () => {
    assert.strictEqual(extractGroqReasoningFromCell(""), undefined);
    assert.strictEqual(extractGroqReasoningFromCell("ContactSales"), undefined);
  });

  it("detects thinking enabled without level", () => {
    const r = extractGroqReasoningFromCell("thinking: enabled");
    assert.deepStrictEqual(r, { level: "medium", maxTokens: undefined, source: "groq-docs-table" });
  });
});

// ---------------------------------------------------------------- modelsFor reasoningMinLevel filter

describe("modelsFor reasoningMinLevel filter", () => {
  const baseProfile = {
    id: "test-provider",
    providerId: "free-test",
    name: "Test",
    tiers: ["G0"] as const,
    role: "register" as const,
    catalog: {
      adapter: "openai-list",
      endpoint: "https://example.com/v1/models",
      auth: "none" as const,
      maxStalenessHours: 24,
    },
    freeFilter: { mode: "native" },
    freeSignals: [],
    quotas: [],
    source: "test",
  } as never;

  const entries = [
    { id: "m-none", name: "No reasoning", reasoning: { level: "none", source: "api" } },
    { id: "m-low", name: "Low", reasoning: { level: "low", source: "api" } },
    { id: "m-medium", name: "Medium", reasoning: { level: "medium", source: "api" } },
    { id: "m-high", name: "High", reasoning: { level: "high", source: "api" } },
    { id: "m-max", name: "Max", reasoning: { level: "max", source: "api" } },
    { id: "m-unknown", name: "Unknown level", reasoning: { level: undefined, source: "api" } },
    { id: "m-no-reasoning", name: "No reasoning field", reasoning: undefined },
  ];

  const makeEngine = (overlay: any) => {
    const snapshot = {
      schemaVersion: 1,
      fetchedAt: new Date().toISOString(),
      channels: {},
      providers: { "free-test": entries },
    };
    return new Engine([baseProfile], snapshot, overlay, {});
  };

  it("no filter when reasoningMinLevel not set", () => {
    const eng = makeEngine({ schemaVersion: 1, enabled: true });
    const models = eng.modelsFor("free-test");
    assert.strictEqual(models.length, entries.length);
  });

  it("filters by min level: medium (unknown level NOT hidden)", () => {
    const eng = makeEngine({ schemaVersion: 1, enabled: true, reasoningMinLevel: "medium" });
    const models = eng.modelsFor("free-test");
    const ids = models.map((m) => m.id).sort();
    // known levels below medium are hidden; unknown-level models are kept
    assert.deepStrictEqual(ids, ["m-high", "m-max", "m-medium", "m-no-reasoning", "m-unknown"]);
  });

  it("filters by min level: high (unknown level NOT hidden)", () => {
    const eng = makeEngine({ schemaVersion: 1, enabled: true, reasoningMinLevel: "high" });
    const models = eng.modelsFor("free-test");
    const ids = models.map((m) => m.id).sort();
    // known levels below high are hidden; unknown-level models are kept
    assert.deepStrictEqual(ids, ["m-high", "m-max", "m-no-reasoning", "m-unknown"]);
  });

  it("per-provider override wins over global (unknown level NOT hidden)", () => {
    const eng = makeEngine({
      schemaVersion: 1,
      enabled: true,
      reasoningMinLevel: "low",
      providers: { "free-test": { reasoningMinLevel: "high" } },
    });
    const models = eng.modelsFor("free-test");
    const ids = models.map((m) => m.id).sort();
    assert.deepStrictEqual(ids, ["m-high", "m-max", "m-no-reasoning", "m-unknown"]);
  });

  it("unknown level is NOT hidden when filter is active", () => {
    const eng = makeEngine({ schemaVersion: 1, enabled: true, reasoningMinLevel: "low" });
    const models = eng.modelsFor("free-test");
    const ids = models.map((m) => m.id);
    // "none" is below "low" -> hidden; unknown-level models are kept
    assert.ok(!ids.includes("m-none"));
    assert.ok(ids.includes("m-unknown"));
    assert.ok(ids.includes("m-no-reasoning"));
  });
});

// ---------------------------------------------------------------- agnesModelDocs (adapter)

describe("agnesModelDocs (adapter)", () => {
  const profile = {
    id: "agnes",
    providerId: "free-agnes",
    name: "Agnes AI",
    tiers: ["G1"] as const,
    role: "register" as const,
    catalog: {
      adapter: "agnes-model-docs",
      endpoint: "https://apihub.agnes-ai.com/v1/models",
      auth: "none" as const,
      maxStalenessHours: 4,
    },
    freeFilter: { mode: "native" },
    freeSignals: ["price-zero"],
    quotas: [],
    source: "test",
  } as never;

  // Mirrors wiki.agnes-ai.com/en/docs/agnes-30-flash: the model id lives in a
  // <code> tag (no backticks), while the page is full of stray backtick
  // tokens (nav, examples, JSX tag names) that must not be mistaken for it.
  const agnesHtml = `
    \`code\` \`p\` \`pre\` _jsx(_components.td,{children:"Context window"})
    <h2 id="model-card">Model</h2>
    <div class="card-content"><span data-as="p"><code>agnes-3.0-flash</code></span></div>
    <p>Output modality Text Context window 512K Maximum output 65,536 tokens</p>
    <p>List price and Angel User Trial Price ... The Angel User Trial Price for all three items is $0.</p>
  `;

  const raw = {
    modelDocs: [{ url: "https://wiki.agnes-ai.com/en/docs/agnes-30-flash", html: agnesHtml }],
  };

  it("determines agnes-3.0-flash, not the first stray backtick token", () => {
    const hits = agnesModelDocs({ profile, raw });
    assert.strictEqual(hits.length, 1);
    assert.strictEqual(hits[0].id, "agnes-3.0-flash");
    assert.strictEqual(hits[0].contextWindow, 512_000);
    assert.strictEqual(hits[0].maxTokens, 65_536);
    assert.strictEqual(hits[0].flags?.isFree, true);
  });

  it("excludes non-free models", () => {
    const nonFree = {
      modelDocs: [{
        url: "https://wiki.agnes-ai.com/en/docs/agnes-x",
        html: `<h2>Model</h2><div><code>agnes-x-pro</code></div>
          <p>Context window 128K Maximum output 8192 tokens</p>
          <p>ContactSales ... List price $1.00</p>`,
      }],
    };
    assert.strictEqual(agnesModelDocs({ profile, raw: nonFree }).length, 0);
  });
});
