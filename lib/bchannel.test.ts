// pi-live-free-models — B-channel + profile tests.
// Run with: node --test lib/bchannel.test.ts
import { strict as assert } from "node:assert";
import { describe, it, mock } from "node:test";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  B_CHANNEL_VENDOR_MAP,
  syncBChannel,
  toProviderModel,
  isImageVideoOnly,
  isNonChatOnly,
  type ProviderModelEntry,
} from "./engine.ts";
import type { Profile } from "./types.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function loadProfile(name: string): Promise<Profile> {
  const text = await readFile(join(__dirname, "..", "profiles", name), "utf8");
  return JSON.parse(text);
}

// ---------------------------------------------------------------- profile properties

describe("profiles: modelgrep (catalog-only)", () => {
  it("is catalog-only, not a register provider, endpoint null", async () => {
    const p = await loadProfile("modelgrep.json");
    assert.strictEqual(p.role, "catalog-only");
    assert.strictEqual(p.providerId, "free-modelgrep");
    assert.strictEqual(p.catalog.endpoint, null);
    assert.strictEqual(p.optIn, undefined);
    assert.deepStrictEqual(p.tiers, ["G0"]);
  });
});

describe("profiles: RU routers (opt-in, no-key)", () => {
  const ruNoKeyProfiles = [
    "orcarouter.json",
  ];

  for (const name of ruNoKeyProfiles) {
    it(`${name}: optIn=true, auth=none, credential.optional=true, c1Pending=true`, async () => {
      const p = await loadProfile(name);
      assert.strictEqual(p.optIn, true);
      assert.strictEqual(p.catalog.auth, "none");
      assert.strictEqual(p.credential?.optional, true);
      assert.strictEqual(p.c1Pending, true);
      assert.deepStrictEqual(p.tiers, ["G0"]);
      assert.strictEqual(p.role, "register");
    });
  }
});

// ---------------------------------------------------------------- B_CHANNEL_VENDOR_MAP

describe("B_CHANNEL_VENDOR_MAP", () => {
  it("maps nvidia and google to registered providers", () => {
    assert.strictEqual(B_CHANNEL_VENDOR_MAP["nvidia"], "free-nim");
    assert.strictEqual(B_CHANNEL_VENDOR_MAP["google"], "free-gemini");
  });

  it("normalizes vendor keys (nvidia-nim, nvidia_nim -> free-nim)", () => {
    assert.strictEqual(B_CHANNEL_VENDOR_MAP["nvidia-nim"], "free-nim");
    assert.strictEqual(B_CHANNEL_VENDOR_MAP["nvidia_nim"], "free-nim");
  });

  it("maps google variants to free-gemini", () => {
    assert.strictEqual(B_CHANNEL_VENDOR_MAP["gemini"], "free-gemini");
    assert.strictEqual(B_CHANNEL_VENDOR_MAP["google-gemini"], "free-gemini");
  });

  it("does NOT map feed-only vendors without registered providers", () => {
    const feedVendors = ["liquid", "particle-ai", "prime-intellect", "recursive", "scaledown", "typesafe", "z-ai"];
    for (const v of feedVendors) {
      assert.strictEqual(B_CHANNEL_VENDOR_MAP[v], undefined, `${v} should not be mapped (no registered provider)`);
    }
  });
});

// ---------------------------------------------------------------- syncBChannel with mocked fetch

describe("syncBChannel provider mapping", () => {
  it("maps modelgrep vendors via B_CHANNEL_VENDOR_MAP; unknown goes to 'unknown'", async () => {
    const fakeBody = {
      data: [
        {
          id: "nvidia/nemotron:free",
          name: "Nemotron",
          provider: "nvidia",
          modality: { input: ["text"], output: ["text"] },
        },
        {
          id: "gemini-2.5-pro",
          name: "Gemini Pro",
          provider: "google",
          modality: { input: ["text"], output: ["text"] },
        },
        {
          id: "prime-intellect/some-model",
          name: "PrimeIntellect Model",
          provider: "prime-intellect",
          modality: { input: ["text"], output: ["text"] },
        },
        {
          id: "orphan-model",
          name: "Orphan",
          modality: { input: ["text"], output: ["text"] },
        },
      ],
    };

    let callCount = 0;
    let lastHeaders: Record<string, string> = {};
    const origFetch = globalThis.fetch;
    (globalThis as any).fetch = async (url: string, init?: any) => {
      callCount++;
      lastHeaders = init?.headers ?? {};
      return new Response(JSON.stringify(fakeBody), {
        status: 200,
        headers: { "content-type": "application/json", etag: "abc123" },
      }) as any;
    };

    try {
      // first call: empty cache, no if-none-match
      const result1 = await syncBChannel();
      assert.strictEqual(callCount, 1);
      assert.strictEqual(lastHeaders["if-none-match"], undefined);

      // nvidia and google keys are grouped by vendor; B_CHANNEL_VENDOR_MAP
      // is applied later in syncAll() to merge into free-nim/free-gemini
      assert.ok("nvidia" in result1.providers);
      assert.strictEqual(result1.providers["nvidia"]?.length, 1);
      assert.strictEqual(result1.providers["nvidia"]?.[0].id, "nvidia/nemotron:free");

      assert.ok("google" in result1.providers);
      assert.strictEqual(result1.providers["google"]?.length, 1);
      assert.strictEqual(result1.providers["google"]?.[0].id, "gemini-2.5-pro");

      // B_CHANNEL_VENDOR_MAP correctly maps these vendors to registered providers
      assert.strictEqual(B_CHANNEL_VENDOR_MAP["nvidia"], "free-nim");
      assert.strictEqual(B_CHANNEL_VENDOR_MAP["google"], "free-gemini");

      // prime-intellect has no registered provider -> stays under its own key
      assert.ok("prime-intellect" in result1.providers);
      assert.strictEqual(result1.providers["prime-intellect"]?.length, 1);
      assert.strictEqual(result1.providers["prime-intellect"]?.[0].id, "prime-intellect/some-model");

      // model without a provider lands under "unknown"
      assert.ok("unknown" in result1.providers);
      assert.strictEqual(result1.providers["unknown"]?.length, 1);
      assert.strictEqual(result1.providers["unknown"]?.[0].id, "orphan-model");

      // channels recorded
      assert.strictEqual(result1.channels["modelgrep"].ok, true);
      assert.strictEqual(result1.channels["modelgrep"].models, 4);

      // second call: ETag cached, if-none-match sent
      const result2 = await syncBChannel();
      assert.strictEqual(callCount, 2);
      assert.strictEqual(lastHeaders["if-none-match"], "abc123");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("handles 304 Not Modified without processing models", async () => {
    let callCount = 0;
    const origFetch = globalThis.fetch;
    (globalThis as any).fetch = mock.fn(async () => {
      callCount++;
      return new Response(null, { status: 304 }) as any;
    });

    try {
      // primary 304 -> break: fallback mirrors are NOT pulled (D4), and the
      // reported count falls back to the previous snapshot channels
      const result = await syncBChannel(undefined, { modelgrep: { models: 42 } });
      assert.strictEqual(callCount, 1);
      assert.strictEqual(result.channels["modelgrep"].ok, true);
      assert.strictEqual(result.channels["modelgrep"].models, 42);
      assert.strictEqual(result.channels["freellm"], undefined);
      // without previous channel state the count is 0 (unknown)
      const fresh = await syncBChannel();
      assert.strictEqual(fresh.channels["modelgrep"].models, 0);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("primary 304 does not fall through to mirrors even when primary cache is cold", async () => {
    let calls: string[] = [];
    const origFetch = globalThis.fetch;
    (globalThis as any).fetch = mock.fn(async (url: string) => {
      calls.push(String(url));
      return new Response(null, { status: 304 }) as any;
    });

    try {
      await syncBChannel();
      assert.strictEqual(calls.length, 1); // only modelgrep fetched
      assert.ok(calls[0]?.includes("modelgrep"));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("primary failure falls through to mirrors", async () => {
    let calls: string[] = [];
    const origFetch = globalThis.fetch;
    (globalThis as any).fetch = mock.fn(async (url: string) => {
      calls.push(String(url));
      if (url.includes("modelgrep")) return new Response(null, { status: 500 }) as any;
      return new Response(
        JSON.stringify({ models: [{ id: "nvidia/nemotron:free", provider: "nvidia" }] }),
        { status: 200 },
      ) as any;
    });

    try {
      const result = await syncBChannel();
      assert.strictEqual(calls.length, 2); // modelgrep failed -> freellm succeeded -> break
      assert.ok(calls[1]?.includes("freellm"));
      assert.strictEqual(result.providers["nvidia"]?.length, 1);
      assert.strictEqual(result.channels["modelgrep"].ok, false);
      assert.strictEqual(result.channels["freellm"].ok, true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

// ---------------------------------------------------------------- D15: modality.output passthrough

describe("toProviderModel D15 output flag", () => {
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

  it("sets flags.output from output array", () => {
    const entry = toProviderModel({ id: "m1", name: "M1", output: ["image"] }, profile);
    assert.deepStrictEqual(entry.flags?.output, ["image"]);
  });

  it("output is undefined when not provided", () => {
    const entry = toProviderModel({ id: "m2", name: "M2" }, profile);
    assert.strictEqual(entry.flags?.output, undefined);
  });

  it("isImageVideoOnly: image-only output with no text input => hidden", () => {
    const entry = toProviderModel({ id: "gen-img", name: "Gen", input: ["image"], output: ["image"] }, profile);
    assert.strictEqual(isImageVideoOnly(entry), true);
  });

  it("isImageVideoOnly: text+image output with text input => kept", () => {
    const entry = toProviderModel({ id: "multi", name: "Multi", input: ["text", "image"], output: ["text", "image"] }, profile);
    assert.strictEqual(isImageVideoOnly(entry), false);
  });

  it("isImageVideoOnly: text-only output => kept", () => {
    const entry = toProviderModel({ id: "chat", name: "Chat", input: ["text"], output: ["text"] }, profile);
    assert.strictEqual(isImageVideoOnly(entry), false);
  });

  it("isImageVideoOnly: B-channel image output with default text input => hidden", () => {
    // syncBChannel only sets flags.output; input defaults to ["text"].
    const entry = toProviderModel({ id: "liquid/img-x", name: "Liquid", output: ["image"] }, profile);
    assert.strictEqual(isImageVideoOnly(entry), true);
  });

  it("isImageVideoOnly: B-channel video output with default text input => hidden", () => {
    const entry = toProviderModel({ id: "decart/youtube-clone-720p", name: "Clone", output: ["video"] }, profile);
    assert.strictEqual(isImageVideoOnly(entry), true);
  });

  it("isImageVideoOnly: reported text output keeps the model even if its id matches a hint", () => {
    const entry = toProviderModel({ id: "my-video-chat", name: "VC", input: ["text"], output: ["text"] }, profile);
    assert.strictEqual(isImageVideoOnly(entry), false);
  });

  it("isImageVideoOnly: id hint still applies when no output modality is reported", () => {
    const entry = toProviderModel({ id: "agnes-video-2.5-flash", name: "A" }, profile);
    assert.strictEqual(isImageVideoOnly(entry), true);
  });

  // ---------------------------------------------------------------- D17: non-chat modality filtering

  it("isNonChatOnly: audio-only output without text => hidden", () => {
    const entry = toProviderModel({ id: "tts-model", name: "TTS", output: ["audio"] }, profile);
    assert.strictEqual(isNonChatOnly(entry), true);
  });

  it("isNonChatOnly: embedding-only output without text => hidden", () => {
    const entry = toProviderModel({ id: "embed-model", name: "Embed", output: ["embedding"] }, profile);
    assert.strictEqual(isNonChatOnly(entry), true);
  });

  it("isNonChatOnly: moderation-only output without text => hidden", () => {
    const entry = toProviderModel({ id: "mod-model", name: "Moderation", output: ["moderation"] }, profile);
    assert.strictEqual(isNonChatOnly(entry), true);
  });

  it("isNonChatOnly: rerank-only output without text => hidden", () => {
    const entry = toProviderModel({ id: "rerank-model", name: "Rerank", output: ["rerank"] }, profile);
    assert.strictEqual(isNonChatOnly(entry), true);
  });

  it("isNonChatOnly: text+audio output => kept (has text)", () => {
    const entry = toProviderModel({ id: "multi-modal", name: "Multi", input: ["text"], output: ["text", "audio"] }, profile);
    assert.strictEqual(isNonChatOnly(entry), false);
  });

  it("isNonChatOnly: unknown non-text modality without text => hidden (conservative)", () => {
    const entry = toProviderModel({ id: "weird-model", name: "Weird", output: ["hologram"] }, profile);
    assert.strictEqual(isNonChatOnly(entry), true);
  });

  it("isImageVideoOnly is alias for isNonChatOnly", () => {
    const entry = toProviderModel({ id: "embed-model", name: "Embed", output: ["embedding"] }, profile);
    assert.strictEqual(isImageVideoOnly(entry), isNonChatOnly(entry));
  });
});
