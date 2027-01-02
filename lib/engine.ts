// pi-live-free-models engine (decisions D1-D16).
// Zero runtime dependencies (D11): node:* + global fetch only.
// The engine owns HTTP hygiene (D8), snapshot/state I/O (D10) and
// ProviderModelConfig mapping; adapters stay pure data (D2).

import {
  mkdir,
  readFile,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import type {
  Adapter,
  CatalogSnapshot,
  Overlay,
  Profile,
  ProviderModelEntry,
  QuotaState,
} from "./types.ts";
import { DEFAULT_QUOTA_STATE, SCHEMA_VERSION, safeReasoningLevel } from "./types.ts";
import { REASONING_OVERRIDES } from "./reasoning-overrides.ts";
import { MAX_TOKENS_OVERRIDES } from "./max-tokens-overrides.ts";

/** D2 adapter registry: name -> pure parser (data in -> data out) */
export type AdapterMap = Record<string, Adapter>;

/**
 * b-channel vendor key -> our registered providerId (NIM/Gemini [86][89]).
 * Only vendors with a registered provider can be merged into /model.
 * modelgrep feed vendors (source [158]): google, liquid, nvidia,
 * particle-ai, prime-intellect, recursive, scaledown, typesafe, z-ai.
 * nvidia/google are mapped to free-nim/free-gemini; the rest (liquid,
 * particle-ai, prime-intellect, recursive, scaledown, typesafe, z-ai)
 * have no registered provider, so they land under key "unknown" and are
 * recorded in channel state only (not merged into any provider catalog).
 */
export const B_CHANNEL_VENDOR_MAP: Record<string, string> = {
  nvidia: "free-nim",
  "nvidia-nim": "free-nim",
  nvidia_nim: "free-nim",
  google: "free-gemini",
  gemini: "free-gemini",
  "google-gemini": "free-gemini",
  deepseek: "free-deepseek",
  "deepseek-ai": "free-deepseek",
};

// ---------------------------------------------------------------- paths

/** D10: <agent-dir>/extensions/pi-live-free-models (agent-dir = $PI_CODING_AGENT_DIR ?? ~/.pi/agent [64]) */
export function stateDir(): string {
  const agentDir = process.env.PI_CODING_AGENT_DIR ?? join(homedir(), ".pi", "agent");
  return join(agentDir, "extensions", "pi-live-free-models");
}

/** Package root (parent of lib/). */
export function pkgDir(): string {
  // jiti (Pi) and node type-stripping both set import.meta.url; fileURLToPath
  // keeps Windows drive paths correct.
  // NOTE: `new URL("..", fileURL)` mis-resolves Windows drive file URLs in
  // Node 22 (drops the directory segment -> file:///F:/), so resolve "." (the
  // module's own directory) and take one dirname instead.
  return dirname(fileURLToPath(new URL(".", import.meta.url)));
}

const overlayPath = () => join(stateDir(), "overlay.json");
const snapshotPath = () => join(stateDir(), "catalog-snapshot.json");
const quotaPath = () => join(stateDir(), "quota-state.json");

// ---------------------------------------------------------------- state I/O (D10: atomic tmp+rename, schemaVersion)

let _writeSeq = 0;
/** D10: atomic tmp+rename with a unique tmp name.
 * syncAll persists the snapshot for every profile in parallel
 * (Promise.allSettled over syncOne), and every saveSnapshot used to target
 * the SAME tmp file `${path}.tmp-${process.pid}`. The first rename
 * consumed the tmp file, so every concurrent rename after it hit
 * ENOENT — exactly the pollinations FAIL in the user's log. A pid +
 * timestamp + monotonic counter makes the tmp name unique per write.
 */
async function atomicWriteJson(path: string, data: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const payload = JSON.stringify(data, null, 2);
  const tmp = `${path}.tmp-${process.pid}-${Date.now()}-${_writeSeq++}`;
  await writeFile(tmp, payload, "utf8");
  try {
    await rename(tmp, path);
  } catch (err) {
    // Windows: rename can fail with EPERM if the target file is open in another
    // process or an antivirus holds a handle. Fall back to a direct overwrite
    // write so the catalog snapshot is never silently lost [D10].
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EPERM") {
      await writeFile(path, payload, "utf8");
      try { await unlink(tmp); } catch { /* tmp cleanup is best-effort */ }
      return;
    }
    throw err;
  }
}

export async function loadOverlay(): Promise<Overlay> {
  try {
    const text = await readFile(overlayPath(), "utf8");
    const parsed = JSON.parse(text) as Overlay;
    if (parsed.schemaVersion !== SCHEMA_VERSION) throw new Error("overlay schemaVersion mismatch");
    const { DEFAULT_OVERLAY } = await import("./types.ts");
    // Merge missing defaults so new fields (e.g. showImageVideoModels) are
    // applied automatically on update without resetting user choices.
    return { ...DEFAULT_OVERLAY, ...parsed } as Overlay;
  } catch {
    const { DEFAULT_OVERLAY } = await import("./types.ts");
    return { ...DEFAULT_OVERLAY };
  }
}

export async function saveOverlay(overlay: Overlay): Promise<void> {
  await atomicWriteJson(overlayPath(), overlay);
}

/** D1: offline startup source. Agent-dir snapshot only (no bundled seed —
 * the catalog is useless offline without network to call models anyway). */
export async function loadSnapshot(): Promise<CatalogSnapshot | undefined> {
  try {
    const text = await readFile(snapshotPath(), "utf8");
    const parsed = JSON.parse(text) as CatalogSnapshot;
    if (parsed.schemaVersion === SCHEMA_VERSION) return parsed;
  } catch {
    /* no agent-dir snapshot yet — first run */
  }
  return undefined;
}

export async function saveSnapshot(snapshot: CatalogSnapshot): Promise<void> {
  await atomicWriteJson(snapshotPath(), snapshot);
}

export async function loadQuotaState(): Promise<QuotaState> {
  try {
    const text = await readFile(quotaPath(), "utf8");
    const parsed = JSON.parse(text) as QuotaState;
    if (parsed.schemaVersion === SCHEMA_VERSION) return parsed;
  } catch {
    /* first run */
  }
  return structuredClone(DEFAULT_QUOTA_STATE);
}

export async function saveQuotaState(state: QuotaState): Promise<void> {
  await atomicWriteJson(quotaPath(), state);
}

// ---------------------------------------------------------------- HTTP hygiene (D8 section 4.2)

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); rej(new Error("aborted")); }, { once: true });
  });

/** modelgrep: client-side 60 req/min/IP token window [80] */
export class Throttle {
  private rpm: number;
  private calls: number[] = [];
  constructor(rpm: number) {
    this.rpm = rpm;
  }
  /** wait until the sliding 60 s window allows another call */
  async wait(signal?: AbortSignal): Promise<void> {
    const now = Date.now();
    this.calls = this.calls.filter((t) => now - t < 60_000);
    if (this.calls.length >= this.rpm) {
      const waitMs = 60_000 - (now - this.calls[0]) + 250;
      await sleep(waitMs, signal);
    }
    this.calls.push(Date.now());
  }
}

export interface HttpResult {
  ok: boolean;
  status: number;
  body?: unknown;
  headers: Record<string, string>;
  /** true when the channel must back off (429/402 with no retry allowed) */
  cooldown?: { ms: number; code?: string };
}

/**
 * fetch with mandatory D8 hygiene:
 * - 30 s deadline; Retry-After -> X-RateLimit-Reset -> 1/2/4/8s backoff, cap 30s, max 3 retries
 * - NEVER auto-retry 402 [79]
 * - x-should-retry: false -> no retry even with Retry-After [142]
 */
export async function httpGet(
  url: string,
  opts: { auth?: string; signal?: AbortSignal; throttle?: Throttle; headers?: Record<string, string> } = {},
): Promise<HttpResult> {
  for (let attempt = 0; ; attempt++) {
    if (opts.throttle) await opts.throttle.wait(opts.signal);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);
    const onOuterAbort = () => controller.abort();
    opts.signal?.addEventListener("abort", onOuterAbort, { once: true });
    let res: Response;
    try {
      res = await fetch(url, {
        headers: {
          accept: "application/json",
          ...(opts.auth ? { authorization: `Bearer ${opts.auth}` } : {}),
          ...opts.headers,
        },
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onOuterAbort);
      // network failure: one retry with backoff, then surface
      if (attempt >= 1) return { ok: false, status: 0, headers: {}, body: { error: String(err) } };
      await sleep(Math.min(30_000, 1000 << attempt));
      continue;
    }
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onOuterAbort);

    const headers: Record<string, string> = {};
    for (const [k, v] of res.headers.entries()) headers[k.toLowerCase()] = String(v);

    if (res.status === 429) {
      // D8/429-observer: capture the body so error.code (e.g.
      // PROMOTION_MODEL_LIMIT_REACHED) survives — without it the per-IP
      // signal is lost [142]. Body is best-effort and small (error JSON).
      let body: unknown;
      try { body = JSON.parse(await res.text()); } catch { body = undefined; }
      const noRetry = headers["x-should-retry"] === "false";
      if (noRetry) {
        // D8/429-observer: record, do not retry [142]
        return { ok: false, status: 429, headers, body, cooldown: { ms: 3_600_000, code: headers["x-should-retry-reason"] } };
      }
      const retryAfter = Number(headers["retry-after"]);
      const reset = Number(headers["x-ratelimit-reset"]);
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : Number.isFinite(reset) && reset > 0
          ? Math.max((reset - Math.floor(Date.now() / 1000)) * 1000, 1000)
          : Math.min(30_000, 1000 << attempt);
      if (attempt >= 3) return { ok: false, status: 429, headers, body, cooldown: { ms: waitMs } };
      await sleep(waitMs, opts.signal);
      continue;
    }
    if (res.status === 402) {
      // D8: NEVER auto-retry credit/budget exhaustion [79]
      return { ok: false, status: 402, headers, cooldown: { ms: 0 } };
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, status: res.status, headers, body: text || undefined };
    }
    const text = await res.text();
    let body: unknown;
    try { body = JSON.parse(text); } catch { body = text; }
    return { ok: true, status: res.status, headers, body };
  }
}

// ---------------------------------------------------------------- mapping (spec 7.2/6)

const ZERO_COST = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

/** Resolve max output tokens: live provider value > manual override (silent provider) > 32768 fallback.
 * Never returns 0 — a zero limit makes Pi truncate the response immediately. */
function resolveMaxTokens(h: { maxTokens?: number }, profile: Profile): number {
  // 1. Live provider value — always wins when present and positive.
  if (typeof h.maxTokens === "number" && h.maxTokens > 0) return h.maxTokens;
  // 2. Manual override for providers that are silent (JS render, missing field).
  const overrideKey = `${profile.providerId}/${h.id}`;
  const override = MAX_TOKENS_OVERRIDES[overrideKey];
  if (override) return override.maxTokens;
  // 3. Conservative fallback to avoid zero-limit truncation.
  // 32768 is enough for most non-reasoning models; reasoning models should
  // have an explicit override in max-tokens-overrides.ts.
  return 32768;
}

export function toProviderModel(h: {
  id: string;
  name?: string;
  input?: string[];
  output?: string[];
  contextWindow?: number;
  maxTokens?: number;
  reasoning?: boolean;
  flags?: Record<string, unknown>;
}, profile: Profile): ProviderModelEntry {
  // ProviderModelConfig required chat fields [119]; cost = USD per 1M tokens [97],
  // all zero for free models. Unknowns get conservative defaults:
  // 128k context / 8k output — the pi-free convention [110] is NOT copied (D11);
  // these are our own seed defaults, replaced by live catalog fields when present.
  const flags: Record<string, unknown> = { ...(h.flags ?? {}) };
  if (h.output) flags.output = h.output;

  // Reasoning priority:
  // 1. Manual override (developer confirmed level for this specific model)
  // 2. Provider signal (already parsed by the adapter; may be medium/undefined/none)
  const overrideKey = `${profile.providerId}/${h.id}`;
  const override = REASONING_OVERRIDES[overrideKey];
  const finalReasoning = override ?? h.reasoning;

  return {
    id: h.id,
    name: h.name ?? h.id,
    input: h.input ?? ["text"],
    cost: { ...ZERO_COST },
    contextWindow: h.contextWindow ?? null,
    // D16: never hardcode provider-specific limits, but null/0 maxTokens causes
    // Pi to truncate responses immediately (thinking tokens consume the
    // entire budget and nothing is left for the actual answer). A sane
    // fallback prevents the "Response was truncated before completion"
    // error for providers that omit max_completion_tokens (e.g. orcarouter
    // free models report pricing.request=0 but no max_completion_tokens).
    // Order: live provider value > manual override (silent provider) > 32768 fallback.
    maxTokens: resolveMaxTokens(h, profile),
    reasoning: finalReasoning,
    flags: {
      ...flags,
      ...(h.contextWindow === undefined ? { contextWindowEstimated: true } : {}),
      ...(h.maxTokens === undefined || h.maxTokens === 0 ? { maxTokensEstimated: true } : {}),
    },
  };
}

/** Modalities that mean the model is NOT a general text-chat model.
 * When output contains only these (and not "text"), the model is hidden
 * from /model by default (D15/D17). */
const NON_CHAT_MODALITIES = new Set(["image", "video", "audio", "embedding", "moderation", "rerank"]);

/** D15/D17: id-based fallback hint for generation-only models (when the
 *  adapter does not report output modality). */
const GENERATION_ONLY_ID_HINTS = /dall.e|midjourney|stable.?diffusion|flux|imagen|ideogram|recraft|sora|runway|pika|luma|kling|hailuo|veo|gen-?[12]|text.to.image|text.to.video|t2i|t2v|image.gen|video.gen|\bvideo\b|\bimage\b/;

/** Order of reasoning levels for comparison: none < low < medium < high < max. */
const REASONING_RANK: Record<string, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  max: 4,
};

/** Effective reasoningMinLevel for a provider: per-provider override wins over global. */
function effectiveReasoningMinLevel(overlay: Overlay, providerId: string): "low" | "medium" | "high" | "max" | undefined {
  const per = overlay.providers?.[providerId];
  return per?.reasoningMinLevel ?? overlay.reasoningMinLevel;
}

/** Effective minContextWindow for a provider: per-provider override wins over global. */
function effectiveMinContextWindow(overlay: Overlay, providerId: string): number | undefined {
  const per = overlay.providers?.[providerId];
  return per?.minContextWindow ?? overlay.minContextWindow;
}

/** D15/D17: true when the entry is NOT a general text-chat model.
 * When the adapter reports output modality, it is the deciding signal:
 * any non-chat modality (image/video/audio/embedding/moderation/rerank)
 * without "text" => not a chat model => hidden; text output present =>
 * the model can chat => kept (id hints never override reported modality).
 * Without modality, fall back to model-id hints. */
export function isNonChatOnly(entry: ProviderModelEntry): boolean {
  const flags = entry.flags ?? {};
  const output = flags.output as string[] | undefined;
  if (Array.isArray(output) && output.length > 0) {
    const hasText = output.includes("text");
    const hasNonChat = output.some((m) => NON_CHAT_MODALITIES.has(m));
    if (hasNonChat && !hasText) return true;
    // Has text (with or without other modalities) => can chat.
    if (hasText) return false;
    // Only non-listed modalities and no text => conservative: hide.
    return true;
  }
  // id-based fallback for catalogs that do not report output modality
  return GENERATION_ONLY_ID_HINTS.test(entry.id.toLowerCase());
}

/** Backward-compatible alias: image/video-only models are a subset of non-chat. */
export function isImageVideoOnly(entry: ProviderModelEntry): boolean {
  return isNonChatOnly(entry);
}

// ---------------------------------------------------------------- sync (D8 section 4.1, 4.2)

export interface SyncResult {
  ok: boolean;
  channel: string;
  models: number;
  error?: string;
  at: string;
}

export class Engine {
  private snapshot: CatalogSnapshot;
  /** profiles kept for enabled-state lookup in modelsFor() */
  readonly profilesForLookup: Profile[];
  /** live quota observations (D10/D7); persisted via saveQuotaState */
  quota: QuotaState;
  readonly overlay: Overlay;
  readonly adapters: AdapterMap;
  private throttle?: Throttle;
  /** B-channel models from vendors with no registered provider (dropped by design). */
  unmappedBChannelModels = 0;

  constructor(profiles: Profile[], snapshot: CatalogSnapshot | undefined, overlay: Overlay, adapters: AdapterMap) {
    this.profilesForLookup = profiles;
    this.snapshot = snapshot ?? {
      schemaVersion: SCHEMA_VERSION,
      fetchedAt: new Date(0).toISOString(),
      channels: {},
      providers: {},
    };
    this.quota = structuredClone(DEFAULT_QUOTA_STATE);
    this.overlay = overlay;
    this.adapters = adapters;
  }

  get state(): QuotaState {
    return this.quota;
  }

  /** D7: empirical-429 (Kilo [142]) — observed ceiling, never invented. */
  record429(providerId: string, scope: string, code: string | undefined): void {
    this.quota.empirical429[providerId] = {
      scope,
      observedAt: new Date().toISOString(),
      shouldRetry: false,
      code: code ?? "rate_limit_exceeded",
    };
  }

  /** D7 response-headers class (Groq [136]): last observed limit headers. */
  recordHeaders(providerId: string, headers: Record<string, string>): boolean {
    const keep: Record<string, unknown> = {};
    let any = false;
    for (const k of ["x-ratelimit-limit-requests", "x-ratelimit-remaining-requests", "x-ratelimit-reset-requests"]) {
      if (headers[k] !== undefined) {
        keep[k] = headers[k];
        any = true;
      }
    }
    if (!any) return false;
    keep.observedAt = new Date().toISOString();
    this.quota.lastHeaders[providerId] = keep;
    return true;
  }

  /** merge b-channel results into the in-memory catalog (D4 B-lane [80][81][82]) */
  mergeExternal(providerId: string, entries: ProviderModelEntry[], at: string): void {
    this.snapshot.providers[providerId] = entries;
    this.snapshot.channels[providerId] = { ok: true, models: entries.length, at };
    this.quota.lastSync[providerId] = at;
    this.snapshot.fetchedAt = at;
  }

  mergeBChannelChannels(channels: Record<string, { ok: boolean; models: number; at: string }>): void {
    for (const [id, c] of Object.entries(channels)) {
      this.snapshot.channels[id] = c;
      this.quota.lastSync[id] = c.at;
    }
  }

  setUnmappedBChannelModels(count: number): void {
    this.unmappedBChannelModels = count;
  }

  private providerEnabled(profile: Profile): boolean {
    if (!this.overlay.enabled) return false;
    const per = this.overlay.providers?.[profile.id];
    if (per?.enabled === false) return false;
    if (profile.optIn && per?.enabled !== true) return false; // G2 opt-in (D5)
    return true;
  }

  /** D1: what refreshModels serves — in-memory cache, NO network.
   *  Non-chat models (image/video/audio/embedding/moderation/rerank-only)
   *  are filtered out unless the overlay opts into showing them (D15/D17).
   *  Models below reasoningMinLevel are filtered out when the overlay sets it (D16);
   *  models with an UNKNOWN reasoning level are NOT hidden (the provider simply
   *  did not report one). Models below minContextWindow are filtered out when set (D17).
   *  The full list stays in the snapshot. */
  modelsFor(providerId: string): ProviderModelEntry[] {
    // Extra guard: if the provider is disabled in the overlay, never serve
    // its models even if Pi still holds a stale registration or snapshot.
    const profile = this.profilesForLookup?.find((p) => p.providerId === providerId);
    if (profile && !this.providerEnabled(profile)) return [];

    let all = this.snapshot.providers[providerId] ?? [];
    if (this.overlay.showImageVideoModels) {
      // keep all, but still apply other filters below
    } else {
      all = all.filter((e) => !isNonChatOnly(e));
    }
    const minLevel = effectiveReasoningMinLevel(this.overlay, providerId);
    if (minLevel) {
      const minRank = REASONING_RANK[minLevel];
      all = all.filter((e) => {
        const r = e.reasoning?.level;
        if (!r) return true; // unknown level -> not hidden (provider silent)
        const rank = REASONING_RANK[r];
        return rank !== undefined && rank >= minRank;
      });
    }
    const minCtx = effectiveMinContextWindow(this.overlay, providerId);
    if (minCtx !== undefined) {
      all = all.filter((e) => {
        const cw = e.contextWindow;
        if (cw === null || cw === undefined) return true; // unknown -> not hidden
        return cw >= minCtx;
      });
    }
    return all;
  }

  /** expose the mutable snapshot for persistence (D10 atomic write) */
  snapshotForWrite(): CatalogSnapshot {
    return this.snapshot;
  }

  async sync(profile: Profile, opts: { authKey?: string; signal?: AbortSignal; adapters?: Engine["adapters"]; appendAudit?: (data: unknown) => void } = {}): Promise<SyncResult> {
    const at = new Date().toISOString();
    const adapters = opts.adapters ?? this.adapters;
    const p = profile.catalog;
    if (!p) {
      return { ok: true, channel: profile.id, models: 0, at };
    }
    try {
      // D2 model-docs: fetch individual model documentation pages listed in
      // catalog.extra.modelDocs BEFORE any early returns, so they are
      // available to any adapter that needs real context-window data from
      // vendor docs instead of hardcoded defaults.
      let modelDocs: Array<{ url: string; html: string }> = [];
      const modelDocsUrls = (p.extra?.modelDocs as string[] ?? []);
      for (const docUrl of modelDocsUrls) {
        try {
          const docRes = await httpGet(docUrl, { signal: opts.signal });
          if (docRes.ok && typeof docRes.body === "string") {
            modelDocs.push({ url: docUrl, html: docRes.body });
          }
        } catch {
          /* best-effort: a single doc page failure must not kill the sync */
        }
      }

      if (!p.endpoint) {
        // b-channel catalog (gemini [89]): discovery happens in syncBChannel,
        // not per-profile. But if modelDocs are provided, still run the
        // adapter to enrich with context window from docs.
        if (modelDocs.length === 0 || !adapters[p.adapter]) {
          return { ok: true, channel: profile.id, models: this.snapshot.providers[profile.providerId]?.length ?? 0, at };
        }
        // Model-docs-only path: run adapter with empty apiBody + modelDocs
        const adapterRaw = { apiBody: undefined, modelDocs };
        const adapter = adapters[p.adapter];
        const hits = adapter ? adapter({ profile, raw: adapterRaw }) : [];
        const entries = hits.map((h) => toProviderModel(h, profile));
        const seen = new Set<string>();
        const deduped: ProviderModelEntry[] = [];
        for (const e of entries) {
          if (seen.has(e.id)) continue;
          seen.add(e.id);
          deduped.push(e);
        }
        this.snapshot.providers[profile.providerId] = deduped;
        this.snapshot.channels[profile.id] = { ok: true, models: deduped.length, at };
        this.quota.lastSync[profile.id] = at;
        this.snapshot.fetchedAt = at;
        return { ok: true, channel: profile.id, models: deduped.length, at };
      }
      // b-channel mode: free models come from syncBChannel, not per-profile HTTP
      if (profile.freeFilter?.mode === "b-channel") {
        return { ok: true, channel: profile.id, models: this.snapshot.providers[profile.providerId]?.length ?? 0, at };
      }
      let url = p.endpoint + (p.query ?? "");
      // D2 static-table filter (Agnes trial [133], Groq docs [136]): fetch
      // the table, parse it with the declared tableAdapter, and pass the
      // confirmed ids to the discovery adapter through extra.tableIds.
      if (profile.freeFilter && profile.freeFilter.mode === "static-table" && profile.freeFilter.endpoint) {
        const tableAdapter = adapters[profile.freeFilter.tableAdapter ?? "static-table"];
        if (tableAdapter) {
          const t = await httpGet(profile.freeFilter.endpoint, { signal: opts.signal });
          const tHits = t.ok ? tableAdapter({ profile, raw: t.body }) : [];
          (p.extra ??= {})!.tableIds = tHits.map((h) => h.id);
        }
      }

      if (p.auth === "bearer" && (!opts.authKey || String(opts.authKey).startsWith("$"))) {
        // no real API key configured — do not hit the endpoint, report empty catalog
        this.snapshot.channels[profile.id] = { ok: true, models: 0, at };
        return { ok: true, channel: profile.id, models: 0, at };
      }
      const res = await httpGet(url, { auth: p.auth === "bearer" ? opts.authKey ?? "" : undefined, signal: opts.signal, throttle: p.rateLimitRpm ? (this.throttle ??= new Throttle(p.rateLimitRpm)) : undefined });
      if (!res.ok) {
        const result: SyncResult = { ok: false, channel: profile.id, models: 0, error: `HTTP ${res.status}`, at };
        if (res.status === 429) this.observe429(profile, res, Boolean(opts.authKey));
        opts.appendAudit?.({ kind: "sync-fail", ...result });
        return result;
      }
      const adapter = adapters[p.adapter];
      // D2 model-docs: any adapter can receive fetched model documentation
      // pages via catalog.extra.modelDocs, alongside the API response body.
      const adapterRaw =
        modelDocs.length > 0
          ? { apiBody: res.body, modelDocs }
          : res.body;
      const hits = adapter ? adapter({ profile, raw: adapterRaw }) : [];
      const entries = hits.map((h) => toProviderModel(h, profile));
      // Dedupe by model id so a duplicated entry in the vendor list can never
      // inflate the served catalog (defensive; adapter is expected to be clean).
      const seen = new Set<string>();
      const deduped: ProviderModelEntry[] = [];
      for (const e of entries) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        deduped.push(e);
      }
      // trial-drift (D7 [133]): a previously $0 model that is no longer $0
      const prevEntries = this.snapshot.providers[profile.providerId] ?? [];
      for (const e of entries) {
        const old = prevEntries.find((x) => x.id === e.id);
        if (old?.flags?.usdPerM !== undefined && e.flags?.usdPerM !== undefined && old.flags.usdPerM !== e.flags.usdPerM) {
          e.flags = { ...e.flags, trialDrifted: true };
        }
      }
      this.snapshot.providers[profile.providerId] = deduped;
      this.snapshot.channels[profile.id] = { ok: true, models: deduped.length, at };
      this.quota.lastSync[profile.id] = at;
      if (profile.quotas.some((q) => q.class === "trial-drift")) {
        // D7: Agnes trial recheck on every catalog sync [133] — adapter sets flags.trialPrice
        const drifted = hits.some((h) => h.flags?.trialDrifted === true);
        this.quota.trialDrift[profile.providerId] = { drifted, checkedAt: at, expected: {}, actual: {} };
      }
      this.snapshot.fetchedAt = at;
      const result: SyncResult = { ok: true, channel: profile.id, models: deduped.length, at };
      opts.appendAudit?.({ kind: "sync", ...result });
      return result;
    } catch (err) {
      this.snapshot.channels[profile.id] = { ok: false, models: this.snapshot.providers[profile.providerId]?.length ?? 0, at, error: String(err) };
      const result: SyncResult = { ok: false, channel: profile.id, models: 0, error: String(err), at };
      return result;
    }
  }

  /** D7 empirical-429 (Kilo [142]): store observed ceiling, never invent limits. */
  private observe429(profile: Profile, res: HttpResult, keyed: boolean): void {
    const b = (res.body ?? {}) as { error?: { code?: string; type?: string }; code?: string };
    // Prefer the body (error.code such as PROMOTION_MODEL_LIMIT_REACHED),
    // fall back to x-should-retry-reason, then the generic code [142].
    const code = b.error?.code ?? b.code ?? res.cooldown?.code ?? "rate_limit_exceeded";
    // C2: anonymous responses carry PROMOTION_MODEL_LIMIT_REACHED (per-IP
    // allowance); signed responses use the shared per-account allowance [142].
    const scope = code === "PROMOTION_MODEL_LIMIT_REACHED" ? "per-ip" : keyed ? "per-account" : "unknown";
    this.quota.empirical429[profile.providerId] = {
      scope,
      observedAt: new Date().toISOString(),
      shouldRetry: false,
      code,
    };
  }

  channelStale(profile: Profile): boolean {
    if (!profile.catalog) return false;
    const hours = this.overlay.providers?.[profile.id]?.pollOverrideHours ?? profile.catalog.maxStalenessHours;
    const last = this.quota.lastSync[profile.id] ?? this.snapshot.channels[profile.id]?.at;
    if (!last) return true;
    const ageMs = Date.now() - Date.parse(last);
    return ageMs > hours * 3_600_000;
  }

  // ---------------------------------------------------------------- D7 status lines (spec section 6)

  statusLines(profiles: Profile[]): string[] {
    const lines: string[] = [];
    for (const p of profiles) {
      const ch = this.snapshot.channels[p.id];
      const age = ch?.at ? `${Math.round((Date.now() - Date.parse(ch.at)) / 60_000)}m` : "never";
      const stale = this.channelStale(p) ? " STALE" : "";
      const n = p.role === "catalog-only" ? "n/a" : String(ch?.models ?? 0);
      let line = `${p.providerId}: tiers=${p.tiers.join("+")} models=${n} last=${age}${stale} ${p.source}`;
      if (!this.overlay.showImageVideoModels) {
        const all = this.snapshot.providers[p.providerId] ?? [];
        const hidden = all.filter((e) => isNonChatOnly(e)).length;
        if (hidden > 0) line += ` [${hidden} non-chat hidden]`;
      }
      // D16: reasoning counts are always shown (independent of images setting).
      const allModels = this.snapshot.providers[p.providerId] ?? [];
      const reasoningModels = allModels.filter((e) => e.reasoning?.level);
      if (reasoningModels.length > 0) {
        const byLevel: Record<string, number> = {};
        for (const e of reasoningModels) {
          const lvl = e.reasoning!.level!;
          byLevel[lvl] = (byLevel[lvl] ?? 0) + 1;
        }
        const detail = Object.entries(byLevel).map(([l, c]) => `${l}: ${c}`).join(", ");
        line += ` [reasoning: ${reasoningModels.length} (${detail})]`;
      }
      // Bearer-auth provider without a configured API key: serve 0 models.
      if (p.catalog?.auth === "bearer" && p.credential?.env && !process.env[p.credential.env]) {
        line += ` [no API key: set ${p.credential.env}]`;
      }
      if (p.c1Pending) line += " [C1 pending: tier unverified]";
      lines.push(line);
      // D7: preconditions always shown (integrity, not cosmetic)
      for (const pre of p.preconditions ?? []) lines.push(`  precondition: ${pre.display}`);
      const showQuotas = this.overlay.providers?.[p.id]?.showQuotas ?? true;
      if (showQuotas) {
        for (const q of p.quotas) lines.push(`  quota[${q.class}]: ${this.quotaLine(p, q)}`);
        if (p.quotas.length === 0) lines.push("  quota[none]: (no published limits)");
      }
      if (p.stability?.sunset) {
        const days = Math.round((Date.parse(p.stability.sunset) - Date.now()) / 86_400_000);
        lines.push(`  sunset: ${p.stability.sunset}${days <= 30 ? ` (${days}d left) [141]` : ""}`);
      }
      if (p.stability?.drift) lines.push(`  note: ${p.stability.drift}`);
    }
    // B-source channels that have no profile (freellm / freellms fallback
    // mirrors [81][82]) are otherwise invisible in /live status — surface them.
    const known = new Set<string>([...profiles.map((p) => p.id), ...profiles.map((p) => p.providerId)]);
    for (const [id, ch] of Object.entries(this.snapshot.channels)) {
      if (known.has(id)) continue;
      const age = ch.at ? `${Math.round((Date.now() - Date.parse(ch.at)) / 60_000)}m` : "never";
      lines.push(`${id}: B-source mirror ok=${ch.ok} models=${ch.models} last=${age} [81][82]`);
    }
    // B-channel vendors without a registered provider are dropped by design
    // (B_CHANNEL_VENDOR_MAP is closed-world). Surface the dropped count.
    if (this.unmappedBChannelModels > 0) {
      lines.push(`b-channel: ${this.unmappedBChannelModels} models dropped (no registered provider for their vendor) [80][81][82]`);
    }
    return lines;
  }

  private quotaLine(p: Profile, q: import("./types.ts").Quota): string {
    switch (q.class) {
      case "none": return q.note ?? "(no published limits)";
      case "precondition": return "see precondition line above";
      case "reset-daily": return `${q.limit ?? "?"} ${q.unit ?? "req/day"}${q.resetUtc ? `, reset ${q.resetUtc} UTC` : ""} [137]`;
      case "reset-rolling-24h": return `${q.limit ?? "?"} ${q.unit ?? "req/24h"} [135]`;
      case "trial-drift": {
        const d = this.quota.trialDrift[p.providerId];
        return d ? `${d.drifted ? "DRIFTED: trial price changed" : "ok (no drift)"}, re-checked ${d.checkedAt ?? "never"} [133]` : "not re-checked yet [133]";
      }
      case "live-counter": {
        const c = this.quota.liveCounters[p.providerId];
        return c ? `${c.used}/${c.limit} ${c.unit ?? "req/day"} [134]` : "counter not fetched yet [134]";
      }
      case "empirical-429": {
        const e = this.quota.empirical429[p.providerId];
        return e ? `last 429 observed ${e.observedAt ?? "?"} (x-should-retry:false) [142]` : "no 429 observed yet [142]";
      }
      case "response-headers": {
        const h = this.quota.lastHeaders[p.providerId];
        return h ? `last headers: ${JSON.stringify(h)} [136]` : "no limit headers observed yet [136]";
      }
      case "reset-hourly":
      case "reset-monthly":
        return "schema-only in v0 (no published value) [142]";
      default:
        return "";
    }
  }
}

// ---------------------------------------------------------------- B channel (spec section 2)

/** ETag / Last-Modified cache per source URL, persists across syncBChannel calls [80]. */
const bChannelEtagCache: Map<string, { etag?: string; lastModified?: string }> = new Map();

/**
 * D4 B-lane: modelgrep primary -> freellm.net -> freellms fallbacks.
 * Feeds profiles with freeFilter mode "b-channel" (NIM [86], Gemini [89]).
 * Returns provider-id -> free model entries.
 */
export async function syncBChannel(
  signal?: AbortSignal,
  /** previous snapshot channels; used to report the last-known model count on 304 */
  prevChannels?: Record<string, { models?: number }>,
): Promise<{ providers: Record<string, ProviderModelEntry[]>; channels: Record<string, { ok: boolean; models: number; at: string }> }> {
  const sources = [
    { id: "modelgrep", url: "https://modelgrep.com/api/v1/models?free=1", rpm: 60 },
    { id: "freellm", url: "https://raw.githubusercontent.com/open-free-llm-api/awesome-freellm-apis/main/status.json", rpm: 0 },
    { id: "freellms", url: "https://raw.githubusercontent.com/freellms/awesome-freellm-apis/main/data/models.json", rpm: 0 },
  ];
  const providers: Record<string, ProviderModelEntry[]> = {};
  const channels: Record<string, { ok: boolean; models: number; at: string }> = {};
  for (const s of sources) {
    const throttle = s.rpm ? new Throttle(s.rpm) : undefined;
    const cached = bChannelEtagCache.get(s.url);
    const res = await httpGet(s.url, {
      throttle,
      signal,
      headers: {
        ...(cached?.etag ? { "if-none-match": cached.etag } : {}),
        ...(cached?.lastModified ? { "if-modified-since": cached.lastModified } : {}),
      },
    });
    const at = new Date().toISOString();
    // 304 Not Modified — content unchanged, save the RPM for the next refresh [80].
    // Primary source alive and unchanged: do NOT pull fallback mirrors (D4),
    // and report the previously known count so /live status stays honest.
    if (res.status === 304) {
      channels[s.id] = { ok: true, models: prevChannels?.[s.id]?.models ?? 0, at };
      if (s.id === "modelgrep") break;
      continue;
    }
    if (!res.ok || typeof res.body !== "object") {
      channels[s.id] = { ok: false, models: 0, at };
      continue; // mutual fallback (D4)
    }
    // cache validators for the next call
    if (res.headers["etag"]) bChannelEtagCache.set(s.url, { ...(cached ?? {}), etag: res.headers["etag"] });
    if (res.headers["last-modified"]) bChannelEtagCache.set(s.url, { ...(cached ?? {}), lastModified: res.headers["last-modified"] });
    let count = 0;
    const list = (res.body as Record<string, unknown>).models ?? (res.body as Record<string, unknown>).data ?? (Array.isArray(res.body) ? res.body : []);
    for (const m of list as Array<Record<string, unknown>>) {
      const entry = toProviderModel({
        id: String(m.id ?? m.model),
        name: String(m.name ?? m.id ?? m.model),
        contextWindow: typeof m.contextWindow === "number" ? m.contextWindow : typeof m.context === "number" ? m.context : typeof m.context_length === "number" ? m.context_length : undefined,
        maxTokens: typeof m.maxTokens === "number" ? m.maxTokens : typeof m.max_output === "number" ? m.max_output : undefined,
        reasoning: (() => {
          const effort = safeReasoningLevel(m.reasoning_effort ?? m.reasoning);
          if (effort) return { level: effort, maxTokens: undefined, source: "reasoning_effort" };
          if (m.reasoning_effort !== undefined || m.reasoning !== undefined) {
            return { level: "medium", maxTokens: undefined, source: "reasoning_effort" };
          }
          if (m.supports_thinking === true) return { level: "medium", maxTokens: undefined, source: "supports_thinking" };
          if (m.supports_thinking === false) return { level: "none", maxTokens: undefined, source: "supports_thinking" };
          if (m.capabilities?.reasoning === true) return { level: "medium", maxTokens: undefined, source: "capabilities.reasoning" };
          return undefined;
        })(),
        flags: { thirdPartyFlag: s.id, free: true, output: Array.isArray(m.modality?.output) ? m.modality.output : undefined },
      }, { id: s.id, providerId: "b-channel", name: s.id, role: "register", tiers: [], catalog: { adapter: "b-channel", endpoint: s.url, auth: "none", maxStalenessHours: 1 }, freeFilter: { mode: "b-channel" }, freeSignals: ["third-party-flag"], quotas: [], source: `[${s.id}] [80][81][82]` } as Profile);
      const vendor = String(m.provider ?? m.vendor ?? m.maker ?? (Array.isArray(m.providers) ? m.providers[0] : undefined) ?? "unknown");
      const key = vendor.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
      (providers[key] ??= []).push(entry);
      count++;
    }
    channels[s.id] = { ok: true, models: count, at };
    if (count > 0) break; // primary succeeded; fallbacks stay warm for the next run
  }
  return { providers, channels };
}
