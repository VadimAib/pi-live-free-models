// pi-live-free-models — reasoning tests.
// Run with: node --test lib/reasoning.test.ts
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { safeReasoningLevel, type ReasoningInfo, type ReasoningLevel } from "./types.ts";
import { Engine } from "./engine.ts";
import { toProviderModel } from "./engine.ts";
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

  it("returns undefined level when only 'thinking enabled' is present", () => {
    const html = `<p>Thinking enabled</p>`;
    const r = extractAgnesReasoning(html);
    assert.deepStrictEqual(r, { level: undefined, maxTokens: undefined, source: "agnes-docs" });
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

  it("returns undefined level when only 'thinking supported' is present", () => {
    const html = `<p>Thinking supported</p>`;
    const r = extractGeminiReasoning(html);
    assert.deepStrictEqual(r, { level: undefined, maxTokens: undefined, source: "gemini-docs" });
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
    assert.deepStrictEqual(r, { level: undefined, maxTokens: undefined, source: "groq-docs-table" });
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

  it("filters by min level: medium", () => {
    const eng = makeEngine({ schemaVersion: 1, enabled: true, reasoningMinLevel: "medium" });
    const models = eng.modelsFor("free-test");
    const ids = models.map((m) => m.id).sort();
    assert.deepStrictEqual(ids, ["m-high", "m-max", "m-medium"]);
  });

  it("filters by min level: high", () => {
    const eng = makeEngine({ schemaVersion: 1, enabled: true, reasoningMinLevel: "high" });
    const models = eng.modelsFor("free-test");
    const ids = models.map((m) => m.id).sort();
    assert.deepStrictEqual(ids, ["m-high", "m-max"]);
  });

  it("per-provider override wins over global", () => {
    const eng = makeEngine({
      schemaVersion: 1,
      enabled: true,
      reasoningMinLevel: "low",
      providers: { "free-test": { reasoningMinLevel: "high" } },
    });
    const models = eng.modelsFor("free-test");
    const ids = models.map((m) => m.id).sort();
    assert.deepStrictEqual(ids, ["m-high", "m-max"]);
  });

  it("unknown level is hidden when filter is active", () => {
    const eng = makeEngine({ schemaVersion: 1, enabled: true, reasoningMinLevel: "low" });
    const models = eng.modelsFor("free-test");
    const ids = models.map((m) => m.id);
    assert.ok(!ids.includes("m-unknown"));
    assert.ok(!ids.includes("m-no-reasoning"));
    assert.ok(!ids.includes("m-none"));
  });
});
