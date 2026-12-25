// openai-list adapter tests (D2 standard parser 1)
// run: node --test --experimental-strip-types pi-free-catalog/test/openai-list.test.ts
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import openaiList from "../adapters/openai-list.ts";

const dir = fileURLToPath(new URL("../fixtures", import.meta.url));
const kilo = JSON.parse(readFileSync(`${dir}/kilo-models.json`, "utf8"));
const openrouter = JSON.parse(readFileSync(`${dir}/openrouter-models.json`, "utf8"));
const groq = JSON.parse(readFileSync(`${dir}/groq-models.json`, "utf8"));
const pollinations = JSON.parse(readFileSync(`${dir}/pollinations-models.json`, "utf8"));
const nim = JSON.parse(readFileSync(`${dir}/nim-models.json`, "utf8"));

const profile = (signals: string[]) => ({ freeSignals: signals, catalog: { extra: {} } });

test("kilo: isFree + zero pricing pass, sentinel -1 excluded, paid excluded", (t) => {
  const hits = openaiList({ profile: profile(["price-zero", "suffix:free", "isFree"]), raw: kilo.data });
  const ids = hits.map((h) => h.id).sort();
  assert.deepEqual(ids, ["nvidia/nemotron-3.5-super-vl:free", "reflection/beam-contributor"]);
  assert.ok(hits.some((h) => h.id === "nvidia/nemotron-3.5-super-vl:free" && h.flags?.isFree === true));
  assert.ok(hits.some((h) => h.id === "reflection/beam-contributor" && h.flags?.mayTrainOnYourPrompts === true));
});

test("openrouter: pricing zeros pass, -1 sentinel excluded", (t) => {
  const hits = openaiList({ profile: profile(["price-zero", "suffix:free"]), raw: openrouter.data });
  const ids = hits.map((h) => h.id).sort();
  assert.deepEqual(ids, ["google/gemma-3-27b-it:free", "mistralai/mistral-small-3.1-24b-instruct:free"]);
});

test("groq: no pricing fields -> no free hits (ContactSales table handled by static-table adapter)", (t) => {
  const hits = openaiList({ profile: profile(["price-zero"]), raw: groq.data });
  assert.deepEqual(hits, []);
});

test("pollinations: per_user_rpm surfaced in flags", (t) => {
  const hits = openaiList({ profile: profile(["price-zero"]), raw: pollinations.data });
  assert.equal(hits.length, 2);
  assert.equal(hits[0]?.flags?.perUserRpm, 20);
});

test("nim: no free flag -> excluded (b-channel discovery instead)", (t) => {
  const hits = openaiList({ profile: profile(["price-zero", "suffix:free"]), raw: nim.data });
  assert.deepEqual(hits, []);
});
