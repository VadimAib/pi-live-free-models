// 429-observer tests (D2 adapter C; D7 empirical-429 + D8 hygiene)
// run: node --test --experimental-strip-types pi-free-catalog/test/429-observer.test.ts
import { test } from "node:test";
import assert from "node:assert";
import observe429, { mergeObservation } from "../adapters/429-observer.ts";
import type { QuotaState } from "../lib/types.ts";

const headers404 = () => ({ "x-should-retry": "false" });

test("anonymous 429 -> per-ip, PROMOTION_MODEL_LIMIT_REACHED, no retry", (t) => {
  const obs = observe429("free-kilo", headers404(), { error: { code: "PROMOTION_MODEL_LIMIT_REACHED", type: "rate_limit_exceeded" } }, false);
  assert.equal(obs.scope, "per-ip");
  assert.equal(obs.code, "PROMOTION_MODEL_LIMIT_REACHED");
  assert.equal(obs.shouldRetry, false);
});

test("keyed 429 -> per-account", (t) => {
  const obs = observe429("free-kilo", headers404(), { error: { code: "rate_limit_exceeded" } }, true);
  assert.equal(obs.scope, "per-account");
  assert.equal(obs.shouldRetry, false);
});

test("x-should-retry:false => never retry even when header present", (t) => {
  const obs = observe429("free-kilo", { ...headers404(), "retry-after": "300" }, { error: { code: "rate_limit_exceeded" } }, true);
  assert.equal(obs.shouldRetry, false);
});

test("mergeObservation stores into quota-state", (t) => {
  const state: QuotaState = { schemaVersion: 1, lastSync: {}, liveCounters: {}, empirical429: {}, trialDrift: {}, lastHeaders: {} };
  const obs = observe429("free-kilo", headers404(), { error: { code: "PROMOTION_MODEL_LIMIT_REACHED" } }, false);
  mergeObservation(state, obs);
  assert.equal(state.empirical429["free-kilo"].scope, "per-ip");
  assert.equal(state.empirical429["free-kilo"].shouldRetry, false);
});
