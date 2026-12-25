// static-table adapter tests (D2 adapter A: Agnes trial [C3] + Groq docs [136])
// run: node --test --experimental-strip-types pi-free-catalog/test/static-table.test.ts
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import staticTable, { parseMarkdownTable } from "../adapters/static-table.ts";

const dir = fileURLToPath(new URL("../fixtures", import.meta.url));
const agnesMd = readFileSync(`${dir}/agnes-wiki-table.md`, "utf8");
const agnesHtml = readFileSync(`${dir}/agnes-wiki-table.html`, "utf8");
const groqMd = readFileSync(`${dir}/groq-docs-table.md`, "utf8");

test("parseMarkdownTable selects the free column by header name", (t) => {
  const rows = parseMarkdownTable(agnesMd, "angel-user-trial");
  assert.equal(rows.length, 5);
  assert.equal(rows[0].model, "agnes-3.0-flash");
  assert.equal(rows[0].usdPerM, 0); // trial column $0
  assert.equal(rows[4].model, "agnes-video-2.5-flash");
  assert.equal(rows[4].usdPerM, null); // ContactSales -> not free
});

test("agnes wiki table: free = $0 on trial column only", (t) => {
  const hits = staticTable({
    profile: { freeFilter: { mode: "static-table", freeColumn: "angel-user-trial" }, quotas: [{ class: "trial-drift" }] } as any,
    raw: agnesMd,
  });
  const ids = hits.map((h) => h.id).sort();
  assert.deepEqual(ids, [
    "agnes-3.0-flash",
    "agnes-image-2.0-flash",
    "agnes-image-2.1-flash",
    "agnes-image-2.5-flash",
  ]);
  for (const h of hits) assert.equal(h.flags?.staticTable, true);
  assert.equal(hits.length, 4);
});

test("groq docs table: ContactSales rows are NOT free", (t) => {
  const hits = staticTable({
    profile: { freeFilter: { mode: "static-table", freeColumn: "price" } } as any,
    raw: groqMd,
  });
  assert.deepEqual(hits, []);
});

// Integration: real HTML page structure (Agnes wiki pricing table).
// staticTable detects <table, converts via htmlTableToLines then parses
// with parseMarkdownTable; free = $0 on ALL trial-column billing rows.
test("agnes real HTML page: table extracted, $0 trial column -> free set", (t) => {
  const hits = staticTable({
    profile: { freeFilter: { mode: "static-table", freeColumn: "angel-user-trial" }, quotas: [{ class: "trial-drift" }] } as any,
    raw: agnesHtml,
  });
  const ids = hits.map((h) => h.id).sort();
  assert.deepEqual(ids, [
    "agnes-3.0-flash",
    "agnes-image-2.0-flash",
    "agnes-image-2.1-flash",
    "agnes-image-2.5-flash",
  ]);
  assert.equal(hits.length, 4);
  for (const h of hits) {
    assert.equal(h.flags?.staticTable, true);
    assert.equal(h.flags?.usdPerM, 0);
  }
});

test("agnes real HTML page: ContactSales row is NOT free", (t) => {
  const hits = staticTable({
    profile: { freeFilter: { mode: "static-table", freeColumn: "angel-user-trial" }, quotas: [] } as any,
    raw: agnesHtml,
  });
  assert.ok(!hits.some((h) => h.id === "agnes-video-2.5-flash"));
  assert.equal(hits.length, 4);
});
