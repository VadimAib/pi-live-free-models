// pi-live-free-models — /live command handler tests (G3).
// Runs the real extension factory against a mock Pi API with network blocked,
// then drives the registered `live` command handler end-to-end.
// Run with: node --test lib/live-command.test.ts
import { strict as assert } from "node:assert";
import { after, before, describe, it } from "node:test";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmp = mkdtempSync(join(tmpdir(), "pifm-live-test-"));
process.env.PI_CODING_AGENT_DIR = tmp;

// Block the network fast: every fetch fails immediately (no retry backoff).
const origFetch = globalThis.fetch;
(globalThis as any).fetch = async () =>
  new Response("network disabled in tests", { status: 500 });

type Note = { msg: string; level?: string };
type LiveCmd = {
  handler: (args?: string, ctx?: unknown) => Promise<void>;
  getArgumentCompletions: (prefix: string) => Array<{ value: string; label: string }>;
};

let factory: (pi: unknown) => Promise<void>;
let liveCmd: LiveCmd;
const registered: string[] = [];
const unregistered: string[] = [];
const piMock: Record<string, unknown> = {
  registerProvider: (name: string) => {
    registered.push(name);
  },
  unregisterProvider: (name: string) => {
    registered.splice(registered.indexOf(name), 1);
    unregistered.push(name);
  },
  registerCommand: (name: string, spec: unknown) => {
    if (name === "live") liveCmd = spec as LiveCmd;
  },
  appendEntry: () => {},
  on: () => {},
};

async function overlayFile() {
  return JSON.parse(readFileSync(join(tmp, "extensions", "pi-live-free-models", "overlay.json"), "utf8"));
}

/** run a /live handler call, capturing its notifications */
function run(args: string) {
  const notes: Note[] = [];
  const ctx = {
    ui: { notify: (msg: string, level?: string) => notes.push({ msg, level }) },
    signal: undefined,
    model: undefined,
  };
  return { notes, exec: () => liveCmd.handler(args, ctx) };
}

before(async () => {
  factory = (await import("../index.ts")).default as typeof factory;
  await factory(piMock);
});

after(() => {
  globalThis.fetch = origFetch;
  delete process.env.PI_CODING_AGENT_DIR;
  rmSync(tmp, { recursive: true, force: true });
});

describe("/live command handler", () => {
  it("factory registers default (non-opt-in) providers only", () => {
    assert.ok(registered.includes("free-openrouter"));
    assert.ok(registered.includes("free-kilo"));
    assert.ok(registered.includes("free-agnes"));
    assert.ok(registered.includes("free-groq"));
    assert.ok(registered.includes("free-pollinations"));
    // opt-in providers are OFF by default — not registered until enabled
    assert.ok(!registered.includes("free-orcarouter"));
    assert.ok(!registered.includes("free-infron"));
    assert.ok(!registered.includes("free-deepseek"));
    assert.ok(!registered.includes("free-cline"));
    assert.ok(!registered.includes("free-gemini"));
    assert.ok(!registered.includes("free-nim"));
    assert.ok(!registered.includes("free-opencode"));
  });

  it("bare /live provider lists every provider with its effective state", () => {
    const { notes, exec } = run("provider");
    return exec().then(() => {
      const list = notes.find((n) => n.msg.includes("providers:"))?.msg ?? "";
      for (const id of ["free-openrouter", "free-kilo", "free-agnes", "free-groq", "free-pollinations"]) assert.ok(list.includes(id));
      // opt-in providers show as "off" in the listing
      assert.match(list, /free-orcarouter \(orcarouter\): off/);
      assert.match(list, /free-deepseek \(deepseek\): off/);
    });
  });

  it("provider on: enables, persists, re-registers, primes the catalog", async () => {
    const { notes, exec } = run("provider free-orcarouter on");
    await exec();
    assert.ok(registered.includes("free-orcarouter"));
    assert.ok(notes.some((n) => n.msg.includes("free-orcarouter enabled") && n.level === "info"));
    const ov = await overlayFile();
    assert.strictEqual(ov.providers?.orcarouter?.enabled, true);
  });

  it("provider off: unregisters and persists", async () => {
    const { exec } = run("provider free-orcarouter off");
    await exec();
    assert.ok(!registered.includes("free-orcarouter"));
    assert.ok(unregistered.includes("free-orcarouter"));
    const ov = await overlayFile();
    assert.strictEqual(ov.providers?.orcarouter?.enabled, false);
  });

  it("arguments are case-insensitive", async () => {
    await run("PROVIDER FREE-ORCAROUTER ON").exec();
    assert.ok(registered.includes("free-orcarouter"));
    await run("Provider free-orcarouter Status").exec();
  });

  it("'provider status' without a known provider id lists all (P5)", () => {
    const { notes, exec } = run("provider status");
    return exec().then(() => {
      assert.ok(notes.some((n) => n.msg.includes("providers:") && n.msg.includes("free-openrouter")));
    });
  });

  it("unknown provider id reports a usage error", () => {
    const { notes, exec } = run("provider free-nope on");
    return exec().then(() => {
      assert.ok(notes.some((n) => n.level === "error" && n.msg.includes('unknown provider "free-nope"')));
    });
  });

  it("global on does NOT clobber an explicit per-provider off (P6)", async () => {
    await run("provider free-orcarouter off").exec(); // explicit off
    await run("on").exec(); // global on
    assert.ok(registered.includes("free-openrouter"));
    assert.ok(!registered.includes("free-orcarouter")); // explicit off survived
  });

  it("global on re-enables opt-ins the user never touched", async () => {
    // orcarouter is explicitly off (previous test): it must stay off
    await run("off").exec();
    await run("on").exec();
    assert.ok(!registered.includes("free-orcarouter"));
    // now clear the explicit off: an untouched opt-in defaults back on
    await run("provider free-orcarouter on").exec();
    await run("off").exec();
    await run("on").exec();
    assert.ok(registered.includes("free-orcarouter"));
    const ov = await overlayFile();
    assert.strictEqual(ov.providers?.orcarouter?.enabled, true);
  });

  it("provider on under global off warns (P2)", async () => {
    await run("provider free-orcarouter off").exec();
    await run("off").exec();
    const { notes, exec } = run("provider free-orcarouter on");
    await exec();
    assert.ok(notes.some((n) => n.level === "warning" && n.msg.includes("globally off")));
    await run("on").exec();
  });

  it("top-level autocomplete offers provider and its ids", () => {
    const top = liveCmd.getArgumentCompletions("p");
    assert.ok(top.some((c) => c.value === "provider"));
    // parts.length === 2: offer provider ids (and "status")
    const ids = liveCmd.getArgumentCompletions("provider free-");
    assert.ok(ids.some((c) => c.value === "free-orcarouter"));
    const idExact = liveCmd.getArgumentCompletions("provider free-orcarouter");
    assert.ok(idExact.some((c) => c.value === "free-orcarouter"));
    assert.ok(!idExact.some((c) => c.value === "on")); // actions only at parts.length >= 3
    // parts.length >= 3: after provider <id>, offer actions
    const acts = liveCmd.getArgumentCompletions("provider free-orcarouter on");
    assert.ok(acts.some((c) => c.value === "on"));
  });
});
