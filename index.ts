// pi-live-free-models — extension entry point (decisions D1-D16).
//
// D1  : in-memory registerProvider + refreshModels, no models.json writes
// D8  : event-driven only (no timers); refreshModels serves the cache
// D10 : state under <agent-dir>/extensions/pi-live-free-models/
// D12 : /live refresh|status|off|on, notify-only, print/json-safe
// D14 : package name pi-live-free-models
//
// Zero runtime dependencies (D11): node:* + host APIs only.

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import {
  B_CHANNEL_VENDOR_MAP,
  Engine,
  loadOverlay,
  loadQuotaState,
  loadSnapshot,
  pkgDir,
  saveOverlay,
  saveQuotaState,
  saveSnapshot,
  syncBChannel,
  isNonChatOnly,
  type SyncResult,
} from "./lib/engine.ts";
import type { Overlay, Profile, ProviderModelEntry } from "./lib/types.ts";
import { SCHEMA_VERSION } from "./lib/types.ts";
import openaiList from "./adapters/openai-list.ts";
import modelsDevV2 from "./adapters/modelsdev-v2.ts";
import staticTable from "./adapters/static-table.ts";
import clineSections from "./adapters/cline-sections.ts";
import groqDocsTable from "./adapters/groq-docs-table.ts";
import agnesModelDocs from "./adapters/agnes-model-docs.ts";
import geminiModelDocs from "./adapters/gemini-model-docs.ts";
import { mergeObservation, observe429 } from "./adapters/429-observer.ts";

const AUDIT_TYPE = "free-models-sync"; // D10 session audit customType
const NS = "free-"; // registered provider prefix (never a builtin id [97])

// ------------------------------------------------------------- profile load

const REQUIRED_PROFILE_FIELDS = ["id", "providerId", "name", "role", "tiers", "catalog", "freeFilter", "freeSignals", "quotas", "source"] as const;
const REQUIRED_CATALOG_FIELDS = ["adapter", "endpoint", "auth", "maxStalenessHours"] as const;
const REQUIRED_FREEFILTER_FIELDS = ["mode"] as const;
const VALID_ROLES = ["register", "catalog-only"] as const;
const VALID_MODES = ["native", "static-table", "b-channel", "section"] as const;

/** Validate a parsed profile; returns a list of human-readable problems (empty = valid). */
function validateProfile(p: unknown, fileName: string): string[] {
  const problems: string[] = [];
  if (typeof p !== "object" || p === null || Array.isArray(p)) {
    return [`${fileName}: profile must be a JSON object`];
  }
  const prof = p as Record<string, unknown>;
  for (const field of REQUIRED_PROFILE_FIELDS) {
    if (!(field in prof)) problems.push(`${fileName}: missing required field "${field}"`);
  }
  if (problems.length > 0) return problems;
  // role
  if (!VALID_ROLES.includes(prof.role as string)) {
    problems.push(`${fileName}: invalid role "${String(prof.role)}" (expected ${VALID_ROLES.join(" | ")})`);
  }
  // tiers
  if (!Array.isArray(prof.tiers) || prof.tiers.some((t: unknown) => typeof t !== "string")) {
    problems.push(`${fileName}: tiers must be an array of strings`);
  }
  // catalog
  const cat = prof.catalog as Record<string, unknown> | undefined;
  if (typeof cat !== "object" || cat === null || Array.isArray(cat)) {
    problems.push(`${fileName}: catalog must be an object`);
  } else {
    for (const field of REQUIRED_CATALOG_FIELDS) {
      if (!(field in cat)) problems.push(`${fileName}: catalog missing required field "${field}"`);
    }
    if (!VALID_MODES.includes((prof.freeFilter as Record<string, unknown> | undefined)?.mode as string)) {
      problems.push(`${fileName}: freeFilter.mode must be one of ${VALID_MODES.join(" | ")}`);
    }
  }
  // freeSignals
  if (!Array.isArray(prof.freeSignals) || prof.freeSignals.some((s: unknown) => typeof s !== "string")) {
    problems.push(`${fileName}: freeSignals must be an array of strings`);
  }
  // quotas
  if (!Array.isArray(prof.quotas)) {
    problems.push(`${fileName}: quotas must be an array`);
  }
  // source
  if (typeof prof.source !== "string" || !prof.source) {
    problems.push(`${fileName}: source must be a non-empty string`);
  }
  return problems;
}

async function loadProfiles(): Promise<Profile[]> {
  const dir = join(pkgDir(), "profiles");
  const names = await readdir(dir, { withFileTypes: true });
  const out: Profile[] = [];
  for (const ent of names) {
    if (!ent.isFile() || !ent.name.endsWith(".json")) continue;
    try {
      const text = await readFile(join(dir, ent.name), "utf8");
      const parsed = JSON.parse(text) as unknown;
      const problems = validateProfile(parsed, ent.name);
      if (problems.length > 0) {
        for (const problem of problems) console.error(`pi-live-free-models: ${problem}`);
        continue;
      }
      out.push(parsed as Profile);
    } catch (err) {
      // a broken profile must not kill the extension (D1: never block startup)
      console.error(`pi-live-free-models: bad profile ${ent.name}: ${String(err)}`);
    }
  }
  return out;
}

// ------------------------------------------------------------- key detection

/** C4/D5: set apiKey explicitly at detection time (env first); G0 lanes
 * register WITHOUT apiKey and rely on the credential channel. */
function apiKeyFor(p: Profile): string | undefined {
  const env = p.credential?.env;
  if (!env) return undefined;
  const found = process.env[env];
  if (found) return found;
  if (p.credential?.optional) return undefined; // G0 anonymous lane [140][143]
  // documented env interpolation, resolved by Pi at request time
  return `$${env}`;
}

/** Combine AbortSignals so the combined signal aborts when any source aborts. */
function combineSignals(...signals: (AbortSignal | undefined)[]): AbortSignal | undefined {
  const active = signals.filter((s): s is AbortSignal => Boolean(s));
  if (active.length === 0) return undefined;
  if (active.length === 1) return active[0];
  const controller = new AbortController();
  for (const s of active) s.addEventListener("abort", () => controller.abort(), { once: true });
  if (active.some((s) => s.aborted)) controller.abort();
  return controller.signal;
}

// ------------------------------------------------------------- the factory

export default async function (pi: ExtensionAPI) {
  const profiles = await loadProfiles();
  const adapters = {
    "openai-list": openaiList,
    "modelsdev-v2": modelsDevV2,
    "static-table": staticTable,
    "cline-sections": clineSections,
    "groq-docs-table": groqDocsTable,
    "agnes-model-docs": agnesModelDocs,
    "gemini-model-docs": geminiModelDocs,
  };

  // ------------------------------------------------- D2: adapter coverage guard
  // Profiles are data-driven (readdir) but adapters are code-registered.
  // A missing adapter is a config error, not a silent skip.
  for (const p of profiles) {
    if (p.role !== "register" || !p.catalog || p.catalog.endpoint === null) continue;
    if (!(p.catalog.adapter in adapters)) {
      console.error(`pi-live-free-models: profile ${p.id} declares adapter "${p.catalog.adapter}" which is not registered; provider will not sync`);
    }
  }

  const overlay = await loadOverlay();
  const snapshot = await loadSnapshot();
  const quota = await loadQuotaState();

  // Clean overlay of providers no longer in profiles.
  // Prevents conflicts with legacy settings (e.g. freerouter/nararouter/teamorouter
  // after their profiles were deleted) and ensures user settings apply only
  // to current providers.
  const knownProviderIds = new Set(profiles.map((p) => p.id));
  if (overlay.providers) {
    let cleaned = false;
    for (const id of Object.keys(overlay.providers)) {
      if (!knownProviderIds.has(id)) {
        delete overlay.providers[id];
        cleaned = true;
      }
    }
    if (cleaned && Object.keys(overlay.providers).length === 0) {
      delete overlay.providers;
    }
    if (cleaned) await saveOverlay(overlay);
  }

  // Clean catalog-snapshot of providers no longer in profiles.
  // Prevents "zombie" models from old versions appearing in /model after
  // extension update (e.g. nararouter/teamorouter/freerouter after their
  // profiles were deleted). Keeps only channels and models for current
  // providerId and profile.id.
  if (snapshot) {
    const knownProviderIds = new Set(profiles.map((p) => p.providerId));
    const knownProfileIds = new Set(profiles.map((p) => p.id));
    let cleaned = false;
    if (snapshot.providers) {
      for (const id of Object.keys(snapshot.providers)) {
        if (!knownProviderIds.has(id)) {
          delete snapshot.providers[id];
          cleaned = true;
        }
      }
    }
    if (snapshot.channels) {
      for (const id of Object.keys(snapshot.channels)) {
        if (!knownProviderIds.has(id) && !knownProfileIds.has(id)) {
          delete snapshot.channels[id];
          cleaned = true;
        }
      }
    }
    if (cleaned) {
      console.error(`pi-live-free-models: cleaned legacy providers from catalog-snapshot`);
      await saveSnapshot(snapshot);
    }
  }

  const engine = new Engine(profiles, snapshot, overlay, adapters);
  engine.quota = quota;

  const audit = (data: unknown) => {
    try {
      pi.appendEntry(AUDIT_TYPE, data);
    } catch {
      /* audit is best-effort (D10) */
    }
  };
  // D5/D12: free-* providers are ON by default so users get free models
  // immediately after installation. A missing/undefined `enabled` (older
  // overlay or fresh install) is treated as enabled.
  const isOn = () => overlay.enabled !== false;
  const isEnabled = (p: Profile) =>
    isOn() &&
    (overlay.providers?.[p.id]?.enabled !== false) &&
    (!p.optIn || overlay.providers?.[p.id]?.enabled === true); // opt-in off by default; explicit on required

  // ------------------------------------------------- D1: register providers

  const registered: string[] = [];
  const registerAll = () => {
    for (const p of profiles) {
      if (p.role !== "register" || !isEnabled(p)) continue;
      pi.registerProvider(p.providerId, {
        name: p.name,
        baseUrl: p.baseUrl,
        api: p.api,
        apiKey: apiKeyFor(p),
        // D8: refreshModels serves the in-memory cache - cheap, NO network.
        // Returned list REPLACES the provider's models (replacement
        // semantics [116]); staleness is bounded by maxStalenessHours.
        async refreshModels(_ctx: unknown): Promise<ProviderModelEntry[]> {
          return engine.modelsFor(p.providerId);
        },
      });
      registered.push(p.providerId);
    }
  };
  const unregisterAll = () => {
    for (const name of registered.splice(0)) pi.unregisterProvider(name);
  };

  /** Re-apply overlay enabled states to the registered provider set. */
  const reRegister = () => {
    unregisterAll();
    registerAll();
  };

  // PI's command input reliably carries only the first two words, so
  // `/live provider <id> on|off` (3-4 words) is mangled by the host on submit
  // (the second word gets replaced by a completion candidate: /live on /live off /live <id>).
  // setProviderState() is shared by the /live provider branch and by the
  // two-word /live-provider-on|off commands below, which work in any PI build.
  type CmdCtx = {
    model?: { provider?: string };
    signal?: AbortSignal;
    ui: { notify: (msg: string, level?: string) => void };
  };

  async function setProviderState(p: Profile, enabled: boolean, ctx: CmdCtx): Promise<void> {
    const notify = ctx.ui.notify.bind(ctx.ui);
    overlay.providers ??= {};
    overlay.providers[p.id] ??= {};
    overlay.providers[p.id].enabled = enabled;
    await saveOverlay(overlay);
    reRegister();

    if (enabled) {
      if (!isOn()) {
        notify(`pi-live-free-models: ${p.providerId} enabled in overlay, but free-* providers are globally off — run /live on to register it`, "warning");
        return;
      }
      // prime the catalog for a freshly enabled provider (mirrors global /live on);
      // otherwise the provider registers with 0 models until the next sync event
      await syncStale(ctx.signal);
      notify(`pi-live-free-models: ${p.providerId} enabled (persisted in overlay) + sync done`, "info");
      return;
    }

    const active = ctx.model?.provider;
    notify(
      active === p.providerId
        ? `pi-live-free-models: ${p.providerId} disabled; active model ${active} is being disabled — switch via /model first`
        : `pi-live-free-models: ${p.providerId} disabled (persisted in overlay)`,
      "warning",
    );
  }

  // ------------------------------------------------- D8: sync machinery

  const syncOne = async (p: Profile, signal?: AbortSignal): Promise<SyncResult> => {
    if (!p.catalog || p.catalog.endpoint === null) {
      return { ok: true, channel: p.id, models: 0, at: new Date().toISOString() };
    }
    try {
      const r = await engine.sync(
        p,
        p.catalog.auth === "bearer"
          ? { authKey: apiKeyFor(p), signal, appendAudit: audit }
          : { signal, appendAudit: audit },
      );
      // commit(): persist snapshot + quota after every per-profile sync
      await saveSnapshot(engine.snapshotForWrite());
      await saveQuotaState(engine.quota);
      return r;
    } catch (err) {
      const result: SyncResult = { ok: false, channel: p.id, models: 0, error: String(err), at: new Date().toISOString() };
      audit?.({ kind: "sync-fail", ...result });
      return result;
    }
  };

  const syncStale = async (signal?: AbortSignal) => {
    const results: SyncResult[] = [];
    for (const p of profiles) {
      if (p.role !== "register") continue; // only register-role profiles are synced here
      if (!isEnabled(p)) continue;
      if (!p.catalog || p.catalog.endpoint === null) continue; // b-channel driven (gemini [89])
      if (engine.channelStale(p)) results.push(await syncOne(p, signal));
    }
    return results;
  };

  const syncAll = async (signal?: AbortSignal) => {
    const forced = (await Promise.allSettled(
      profiles
        .filter((p) => p.role === "register" && isEnabled(p) && p.catalog && p.catalog.endpoint !== null)
        .map((p) => syncOne(p, signal)),
    )) as PromiseFulfilledResult<SyncResult>[];
    // B channel (D4): modelgrep -> freellm -> freellms mutual fallbacks [80][81][82]
    try {
      const b = await syncBChannel(signal, engine.snapshotForWrite().channels);
      let unmapped = 0;
      for (const [vendor, entries] of Object.entries(b.providers)) {
        const target = B_CHANNEL_VENDOR_MAP[vendor.toLowerCase()];
        if (target) {
          engine.mergeExternal(target, entries, b.channels["modelgrep"]?.at ?? new Date().toISOString());
        } else {
          unmapped += entries.length;
        }
      }
      engine.setUnmappedBChannelModels(unmapped);
      engine.mergeBChannelChannels(b.channels);
      await saveSnapshot(engine.snapshotForWrite());
    } catch (err) {
      console.error(`pi-live-free-models: b-channel failed: ${String(err)}`);
    }
    return forced.filter((r) => r.status === "fulfilled").map((r) => r.value);
  };

  // D1/D12: register providers immediately so /model serves the snapshot
  // offline-first (stale-while-revalidate). Network refresh is warmed in the
  // background by startupRefresh() and never blocks provider registration or
  // boot. On a fresh install the snapshot is empty, so models appear once the
  // background sync completes instead of delaying startup.
  registerAll();

  // One coalesced startup refresh shared with session_start — no duplicate
  // network hits, and failures of single providers never wipe good snapshot data.
  let refreshInFlight: Promise<void> | null = null;

  /** Total number of models currently in the in-memory snapshot. */
  const countSnapshotModels = (): number => {
    let total = 0;
    for (const entries of Object.values(engine.snapshot.providers ?? {})) {
      total += entries.length;
    }
    return total;
  };

  /** Set when warm-up adds models compared to the last on-disk snapshot. */
  let warmupAddedModels = false;

  /** Stale-while-revalidate startup refresh (D1: never blocks startup).
   *  - stale channels sync CONCURRENTLY: a dead/slow endpoint does not
   *    serial-block the rest
   *  - hard 8 s deadline aborts lingering requests
   *  - B channel (modelgrep -> NIM/Gemini) primed too, ETag-cached
   *  - only the originator reports via onSummary
   */
  const startupRefresh = async (
    signal?: AbortSignal,
    onSummary?: (s: { ok: number; total: number; bOk: number; elapsed: number }) => void,
  ): Promise<void> => {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      const started = Date.now();
      let ok = 0,
        bOk = 0,
        total = 0;
      try {
        const deadlineController = new AbortController();
        const deadlineTimer = setTimeout(() => deadlineController.abort(), 8_000);
        const signal_ = combineSignals(signal, deadlineController.signal);

        const modelsBefore = countSnapshotModels();
        const stale = profiles.filter(
          (p) =>
            p.role === "register" &&
            isEnabled(p) &&
            p.catalog &&
            p.catalog.endpoint !== null &&
            engine.channelStale(p),
        );
        total = stale.length;

        // concurrent per-profile syncs; a slow/dead endpoint does not stall the others
        const settled = await Promise.allSettled(stale.map((p) => syncOne(p, signal_)));
        clearTimeout(deadlineTimer);
        ok = settled.filter((r) => r.status === "fulfilled" && r.value.ok).length;

        // B channel primed at startup (modelgrep -> NIM/Gemini [80][81][82])
        try {
          const b = await syncBChannel(signal_, engine.snapshotForWrite().channels);
          let unmapped = 0;
          for (const [vendor, entries] of Object.entries(b.providers)) {
            const target = B_CHANNEL_VENDOR_MAP[vendor.toLowerCase()];
            if (target) {
              engine.mergeExternal(target, entries, b.channels["modelgrep"]?.at ?? new Date().toISOString());
            } else {
              unmapped += entries.length;
            }
          }
          engine.setUnmappedBChannelModels(unmapped);
          engine.mergeBChannelChannels(b.channels);
          bOk = Object.values(b.channels).filter((c) => c.ok).length;
        } catch (err) {
          console.error(`pi-live-free-models: b-channel startup refresh failed: ${String(err)}`);
        }

        await saveSnapshot(engine.snapshotForWrite());
        await saveQuotaState(engine.quota);

        const modelsAfter = countSnapshotModels();
        if (modelsAfter > modelsBefore) warmupAddedModels = true;
      } catch (err) {
        console.error(`pi-live-free-models: startup refresh failed: ${String(err)}`);
      }
      onSummary?.({ ok, total, bOk, elapsed: Date.now() - started });
    })();
    return refreshInFlight;
  };

  // warm the catalog without blocking boot; session_start joins this promise
  registerAll();
  void startupRefresh();

  // ------------------------------------------------- D8: event triggers

  pi.on("session_start", async (_event, ctx) => {
    // Join the coalesced startup refresh launched at extension load — never
    // start a competing sync. Notify once when the warm-up settles.
    const notify = ctx.ui.notify.bind(ctx.ui);
    const p = refreshInFlight ?? (refreshInFlight = startupRefresh(ctx.signal));
    void p.then(() => {
      if (warmupAddedModels) {
        warmupAddedModels = false;
        notify(
          "pi-live-free-models: new free models appeared in the catalog — run /reload for them to show in /model",
          "info",
        );
      } else {
        notify(
          "pi-live-free-models: startup catalog warm-up complete — free models served from snapshot",
          "info",
        );
      }
    });
  });

  pi.on("model_select", async (event, ctx) => {
    const provider = (event as { model?: { provider?: string } }).model?.provider;
    if (!provider?.startsWith(NS)) return;
    const p = profiles.find((x) => x.providerId === provider);
    if (p && engine.channelStale(p)) void syncStale(ctx.signal); // opportunistic, never blocks
  });

  pi.on("before_provider_request", (_event, ctx) => {
    const provider = ctx.model?.provider;
    if (!provider?.startsWith(NS)) return;
    const p = profiles.find((x) => x.providerId === provider);
    // D8: staleness at call time -> background sync; the call proceeds.
    if (p && engine.channelStale(p)) void syncStale(ctx.signal);
  });

  pi.on("agent_settled", async (_event) => {
    // idle sweep: retry failed/stale channels outside cooldown (D8)
    if (!isOn()) return;
    void syncStale();
  });

  // D7 empirical-429 observer + response-headers display class [136][142]
  pi.on("after_provider_response", async (event) => {
    const ev = event as { provider?: string; status?: number; headers?: Record<string, string> };
    if (typeof ev.status !== "number" || !ev.provider?.startsWith(NS)) return;
    const p = profiles.find((x) => x.providerId === ev.provider);
    if (!p) return;
    const h: Record<string, string> = {};
    for (const [k, v] of Object.entries(ev.headers ?? {})) h[k.toLowerCase()] = String(v);
    if (ev.status === 429 && p.quotas.some((q) => q.class === "empirical-429")) {
      // after_provider_response carries status + headers only [docs]; the
      // 429 body (error.code) is not visible there, so PROMOTION_MODEL_LIMIT_
      // REACHED codes arrive via the sync path instead (skeleton limitation).
      const obs = observe429(p.providerId, h, undefined, Boolean(apiKeyFor(p)));
      mergeObservation(engine.quota, obs);
      await saveQuotaState(engine.quota);
      audit({ kind: "429", provider: p.providerId, ...obs });
    }
    if (p.quotas.some((q) => q.class === "response-headers")) {
      if (engine.recordHeaders(p.providerId, h)) await saveQuotaState(engine.quota);
    }
  });

  pi.on("session_shutdown", async () => {
    audit({ kind: "shutdown", registered: [...registered], at: new Date().toISOString() });
    // D8: no timers/watchers to close; state is already on disk (D10).
  });

  // ------------------------------------------------- D12: /live commands

  pi.registerCommand("live", {
    description: "pi-live-free-models: /live refresh|status|off|on|images|provider (D12)",
    getArgumentCompletions: (prefix: string) => {
      const parts = (prefix ?? "").trim().split(/\s+/).filter(Boolean);
      const top = ["refresh", "status", "off", "on", "images", "context-window"];
      if (parts.length === 0) return top.map((v) => ({ value: v, label: v }));
      if (parts[0] === "images") {
        if (parts.length === 1) return []; // "images" complete — need a space before on/off/status
        return ["on", "off", "status"]
          .filter((a) => a.startsWith((parts[1] ?? "").toLowerCase()))
          .map((v) => ({ value: v, label: v }));
      }
      if (parts[0] === "context-window") {
        if (parts.length === 1) return []; // "context-window" complete — need a space before on/off/status
        return ["on", "off", "status"]
          .filter((a) => a.startsWith((parts[1] ?? "").toLowerCase()))
          .map((v) => ({ value: v, label: v }));
      }

      return top
        .filter((a) => a.startsWith(parts[0]!))
        .map((v) => ({ value: v, label: v }));
    },
    handler: async (args, ctx) => {
      // dispatch on the FIRST token only: "/live provider x on" must reach
      // the provider branch even though the full string differs from "provider"
      const sub = ((args ?? "").trim().split(/\s+/)[0] ?? "").toLowerCase();
      switch (sub) {
        case "":
        case "help":
          ctx.ui.notify("usage: /live refresh|status|off|on|images|context-window|provider", "info");
          return;
        case "refresh": {
          const notify = ctx.ui.notify.bind(ctx.ui);
          const modelsBefore = countSnapshotModels();
          const results = await syncAll(ctx.signal);
          const modelsAfter = countSnapshotModels();
          const added = modelsAfter - modelsBefore;
          // Pi caches provider models at registration time; re-register so the
          // updated snapshot (incl. B-channel merges) is served immediately
          // without requiring the user to run /reload.
          reRegister();
          const lines = results.map((r) => `${r.channel} ${r.ok ? "ok" : "FAIL"} ${r.models} free ${r.error ?? ""}`.trim());
          const suffix = added > 0 ? `\n+${added} new models — they are already in /model` : "";
          notify(`pi-live-free-models: ${results.filter((r) => r.ok).length}/${results.length} channels ok\n${lines.join("\n")}${suffix}`, "info");
          return;
        }
        case "status": {
          const lines = engine.statusLines(profiles);
          ctx.ui.notify(`pi-live-free-models status (${SCHEMA_VERSION}):\n${lines.join("\n")}`, "info");
          return;
        }
        case "off": {
          const notify = ctx.ui.notify.bind(ctx.ui);
          const active = ctx.model?.provider;
          overlay.enabled = false;
          await saveOverlay(overlay);
          unregisterAll();
          notify(
            active?.startsWith(NS)
              ? `pi-live-free-models: OFF - active model ${active} is being disabled; switch via /model first (D12 edge)`
              : "pi-live-free-models: OFF - all free-* providers unregistered (persisted in overlay.json)",
            "warning",
          );
          return;
        }
        case "on": {
          const notify = ctx.ui.notify.bind(ctx.ui);
          overlay.enabled = true;
          // D5: enable all G2 opt-in providers when turning on;
          // the $5 balance precondition is surfaced in /live status [137].
          // An explicit per-provider off (`/live provider <id> off`) wins over
          // the global on — only default opt-ins that the user never touched.
          for (const p of profiles) {
            if (p.optIn && overlay.providers?.[p.id]?.enabled !== false) {
              overlay.providers ??= {};
              overlay.providers[p.id] ??= {};
              overlay.providers[p.id].enabled = true;
            }
          }
          await saveOverlay(overlay);
          registerAll();
          await syncStale(ctx.signal);
          notify(`pi-live-free-models: ON - ${registered.length} providers registered + sync done`, "info");
          return;
        }
        case "images": {
          const notify = ctx.ui.notify.bind(ctx.ui);
          const sub = (args ?? "").replace(/^images\s*/i, "").trim().toLowerCase();
          switch (sub) {
            case "on":
            case "show":
              overlay.showImageVideoModels = true;
              await saveOverlay(overlay);
              notify(
                "pi-live-free-models: non-chat models (image/video/audio/embedding/moderation/rerank-only) revealed — they now appear in /model (persisted in overlay)",
                "info",
              );
              return;
            case "off":
            case "hide":
              overlay.showImageVideoModels = false;
              await saveOverlay(overlay);
              notify(
                "pi-live-free-models: non-chat models hidden from /model by default (persisted in overlay)",
                "info",
              );
              return;
            case "status":
            case "": {
              const providers = engine.snapshotForWrite().providers;
              const all = Object.values(providers).flat();
              const hidden = all.filter((e) => isNonChatOnly(e)).length;
              notify(
                `pi-live-free-models: non-chat models ${overlay.showImageVideoModels ? "revealed" : "hidden"} by default; ${hidden} non-chat models hidden / ${all.length} total`,
                "info",
              );
              return;
            }
            default:
              ctx.ui.notify(`pi-live-free-models: usage: /live images on|off|status`, "error");
          }
          return;
        }
        case "context-window": {
          const notify = ctx.ui.notify.bind(ctx.ui);
          const sub = (args ?? "").replace(/^context-window\s*/i, "").trim().toLowerCase();
          switch (sub) {
            case "on":
            case "show":
              overlay.minContextWindow = 32768;
              await saveOverlay(overlay);
              reRegister();
              notify(
                "pi-live-free-models: context-window filter ON — models below 32768 tokens hidden from /model (persisted in overlay)",
                "info",
              );
              return;
            case "off":
            case "hide":
              overlay.minContextWindow = undefined;
              await saveOverlay(overlay);
              reRegister();
              notify(
                "pi-live-free-models: context-window filter OFF — all models shown in /model (persisted in overlay)",
                "info",
              );
              return;
            case "status":
            case "": {
              const minCtx = overlay.minContextWindow;
              const providers = engine.snapshotForWrite().providers;
              const all = Object.values(providers).flat();
              let hidden = 0;
              if (minCtx !== undefined) {
                hidden = all.filter((e) => {
                  const cw = e.contextWindow;
                  return cw !== null && cw !== undefined && cw < minCtx;
                }).length;
              }
              notify(
                `pi-live-free-models: context-window filter ${minCtx !== undefined ? `ON (min ${minCtx})` : "OFF"}; ${hidden} models hidden / ${all.length} total`,
                "info",
              );
              return;
            }
            default:
              ctx.ui.notify(`pi-live-free-models: usage: /live context-window on|off|status`, "error");
          }
          return;
        }

        default:
          ctx.ui.notify(`pi-live-free-models: unknown subcommand "${sub}" - usage: /live refresh|status|off|on|images|context-window|provider`, "error");
      }
    },
  });

  // PI's command input reliably carries only the first two words, so
  // `/live provider <id> on|off` (3-4 words) is mangled by the host on submit
  // (the second word gets replaced by a completion candidate).
  // These two-word top-level commands (`/provider-on <id>`, `/provider-off <id>`)
  // are the PI-safe way to enable/disable a single provider; they share
  // setProviderState() with the /live provider branch.
  const providerIdCompletions = (prefix: string) =>
    profiles
      .map((p) => p.providerId)
      .filter((v) => v.startsWith(prefix ?? ""))
      .map((v) => ({ value: v, label: v }));

  const providerToggle = (verb: "on" | "off", enabled: boolean) => ({
    description: `pi-live-free-models: ${enabled ? "enable" : "disable"} a free-* provider (PI-safe, two words: /provider-${verb} <id>)`,
    getArgumentCompletions: providerIdCompletions,
    handler: async (args: string, ctx: { model?: { provider?: string }; signal?: AbortSignal; ui: { notify: (msg: string, level?: string) => void } }) => {
      const id = (args ?? "").trim().split(/\s+/)[0];
      if (!id) {
        ctx.ui.notify(`pi-live-free-models: usage: /provider-${verb} <provider-id>`, "error");
        return;
      }
      const p = profiles.find((x) => x.providerId === id || x.id === id);
      if (!p) {
        ctx.ui.notify(`pi-live-free-models: unknown provider "${id}" - run /live provider to list`, "error");
        return;
      }
      await setProviderState(p, enabled, { model: ctx.model, signal: ctx.signal, ui: ctx.ui });
    },
  });

  pi.registerCommand("provider-on", providerToggle("on", true));
  pi.registerCommand("provider-off", providerToggle("off", false));
}
