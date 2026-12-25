// cline-sections adapter tests (D2 adapter B; catalog-only [D5])
// run: node --test --experimental-strip-types pi-free-catalog/test/cline-sections.test.ts
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import clineSections from "../adapters/cline-sections.ts";

const dir = fileURLToPath(new URL("../fixtures", import.meta.url));
const cline = JSON.parse(readFileSync(`${dir}/cline-recommended.json`, "utf8"));

test("the 'free' section (cline-free/*) is the free signal", (t) => {
  const hits = clineSections({
    profile: { freeFilter: { mode: "section", section: "free", idPrefix: "cline-free/" } } as any,
    raw: cline,
  });
  const ids = hits.map((h) => h.id).sort();
  assert.deepEqual(ids, ["cline-free/claude-3-7-sonnet", "cline-free/deepseek-chat-v3-0324"]);
  for (const h of hits) assert.equal(h.flags?.catalogOnly, true);
});

test("the recommended section returns its models (section-driven, not free-filtered)", (t) => {
  const hits = clineSections({
    profile: { freeFilter: { mode: "section", section: "recommended" } } as any,
    raw: cline,
  });
  assert.equal(hits.length, 2);
});
