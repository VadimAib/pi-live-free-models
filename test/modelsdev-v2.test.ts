// modelsdev-v2 adapter tests (D2 standard parser 2)
// run: node --test --experimental-strip-types pi-free-catalog/test/modelsdev-v2.test.ts
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import modelsDevV2 from "../adapters/modelsdev-v2.ts";

const dir = fileURLToPath(new URL("../fixtures", import.meta.url));
const opencode = JSON.parse(readFileSync(`${dir}/opencode-models.json`, "utf8"));

test("free = cost.text.input.price == 0; paid excluded", (t) => {
  const hits = modelsDevV2({ profile: { catalog: { extra: {} } } as any, raw: opencode.models });
  const ids = hits.map((h) => h.id).sort();
  assert.deepEqual(ids, ["beam-free", "big-pickle", "deepseek-v4.1-flash-free", "glm-5-free"]);
  for (const h of hits) assert.equal(h.flags?.price, 0);
});

test("custom freeCostPath", (t) => {
  const hits = modelsDevV2({
    profile: { catalog: { extra: { freeCostPath: "cost.text.input.price" } } } as any,
    raw: opencode.models,
  });
  assert.equal(hits.length, 4);
});
