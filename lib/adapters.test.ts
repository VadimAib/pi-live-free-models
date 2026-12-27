// pi-live-free-models — adapter import smoke tests.
// Guards against import-specifier regressions (e.g. extensionless relative
// imports that break under native Node type stripping). Run with:
// node --test lib/adapters.test.ts
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import openaiList from "../adapters/openai-list.ts";
import modelsDevV2 from "../adapters/modelsdev-v2.ts";
import staticTable from "../adapters/static-table.ts";
import clineSections from "../adapters/cline-sections.ts";
import groqDocsTable from "../adapters/groq-docs-table.ts";
import agnesModelDocs from "../adapters/agnes-model-docs.ts";
import geminiModelDocs from "../adapters/gemini-model-docs.ts";
import { mergeObservation, observe429 } from "../adapters/429-observer.ts";
import { safeReasoningLevel } from "./types.ts";

describe("adapter imports resolve at runtime", () => {
  it("every adapter default export is a function", () => {
    for (const [name, adapter] of Object.entries({
      openaiList,
      modelsDevV2,
      staticTable,
      clineSections,
      groqDocsTable,
      agnesModelDocs,
      geminiModelDocs,
    })) {
      assert.equal(typeof adapter, "function", `${name} is not a function`);
    }
  });

  it("429-observer helpers are functions", () => {
    assert.equal(typeof mergeObservation, "function");
    assert.equal(typeof observe429, "function");
  });

  it("safeReasoningLevel is a runtime value (not a type-only import)", () => {
    assert.equal(typeof safeReasoningLevel, "function");
    assert.equal(safeReasoningLevel("high"), "high");
    assert.equal(safeReasoningLevel("ultra"), undefined);
  });
});
