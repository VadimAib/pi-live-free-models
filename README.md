# pi-live-free-models

Auto-updating catalog of **free LLM models** for the Pi coding agent.

**Version:** 1.12.0

**GitHub about:** `Auto-updating catalog of free LLM models for the Pi coding agent`
**Topics:** `pi`, `pi-agent`, `pi-extension`, `llm`, `free-llm`, `model-catalog`, `live-catalog`, `opencode`, `kilo`, `openrouter`

**Decisions:** D1–D17.
**Name:** `pi-live-free-models` (D14; supersedes D12 candidate `pi-models-live`). Command namespace `/live` is unchanged.

## What it does

Registers free-model providers in-memory via `pi.registerProvider()` + `refreshModels()` (never writes `models.json` — D1), refreshes catalogs event-driven (no timers — D8), and exposes `/live refresh|status|off|on` (D12). Ships G0+G1 providers by default; G2 (Infron) is opt-in with a `$5` balance precondition surfaced before first use (D5). Local/self-hosted endpoints are out of scope (D6) — see `pi-openai-api-models-sync` [90] / `pi-custom-model-provider` [148].

## Structure

```
pi-live-free-models/
├── index.ts              extension factory: D1/D8 triggers, D12 /live commands
├── package.json          pi manifest, zero runtime dependencies (D11)
├── lib/
│   ├── types.ts          Profile, Quota, Overlay, CatalogSnapshot, ProviderModelEntry schemas
│   ├── engine.ts         sync engine: HTTP hygiene, snapshot/state I/O, mapping, B-channel
│   ├── reasoning.test.ts unit tests for reasoning levels (node --test)
│   ├── bchannel.test.ts  unit tests for B-channel mapping, D15 hiding, profile shape
│   ├── adapters.test.ts  import smoke tests for all adapters
│   ├── live-command.test.ts end-to-end tests for the /live handler (mock Pi API, G3)
│   ├── reasoning-overrides.ts   static manual overrides for reasoning levels when provider does not report them
│   └── max-tokens-overrides.ts  static manual overrides for maxTokens when provider omits max_completion_tokens / limit.output
├── adapters/             D2 parsers (pure data in/out, no side effects)
│   ├── openai-list.ts    standard parser 1 (OpenRouter/Kiko/Pollinations/Infron)
│   ├── modelsdev-v2.ts   standard parser 2 (OpenCode models.dev v2)
│   ├── static-table.ts   adapter A (Agnes wiki pricing table)
│   ├── cline-sections.ts adapter B (Cline recommended-models free section)
│   ├── groq-docs-table.ts adapter C (Groq docs HTML table: context window from console.groq.com)
│   ├── agnes-model-docs.ts adapter D (Agnes model doc pages: context window from wiki.agnes-ai.com)
│   ├── gemini-model-docs.ts adapter E (Gemini model doc pages: context window from docs.cloud.google.com)
│   └── 429-observer.ts   adapter F (empirical-429 observer for Kilo)
├── profiles/*.json       13 D2 profiles: openrouter, kilo, opencode, agnes, groq,
│                         cline, infron, pollinations, nvidia-nim, gemini,
│                         deepseek (opt-in — one-time 5M free grant, no recurring free tier [44]),
│                         modelgrep (catalog-only discovery),
│                         orcarouter (opt-in)
└── sources/, 00-overview.md   research notes (git-only; NOT in the npm package —
                               see `files` whitelist in package.json)
```

> `sources/` and `00-overview.md` are research material behind the profiles; they are
> tracked in git but excluded from the published npm package (package.json `files`),
> and no code references them.

## How to run

With the Pi harness (1.12.0):

```bash
# quick test (no install)
pi -e ./index.ts

# or install into the agent extensions directory for auto-discovery / /reload
# copy the whole folder into ~/.pi/agent/extensions/ (or PI_CODING_AGENT_DIR override)
```

## Install as a Pi package

`pi-live-free-models` is a plain directory with a `pi` manifest (`"pi": { "extensions": ["./index.ts"] }`) and **zero runtime dependencies** (D11) — only `node:*` + Pi's host APIs [98]. Install and manage it like any Pi package:

```bash
# one-off try without installing (cached under ~/.pi/agent/tmp/extensions/) [98]
pi -e ./index.ts

# install from a local path (personal declaration in ~/.pi/agent/settings.json) [98]
pi install ./pi-live-free-models

# from git (default branch `main`; reconciled by `pi update --extensions`) [98]
# The default branch is `main`; `master` does not exist and must not be created.
pi install git:github.com/<you>/pi-live-free-models@main

# from npm (after publishing to the registry) [98]
pi install npm:pi-live-free-models@1.12.0

pi list               # show configured packages
pi remove <source>    # remove a package
pi update --extensions# reconcile all installations
```

Personal declarations live in `~/.pi/agent/settings.json`; pass `--local`/`-l` to write to `.pi/settings.json` instead. Packages load only after project trust is granted — review third-party sources before trusting [98]. Adding `"keywords": ["pi-package"]` makes the package eligible for the Pi package gallery (pi.dev/packages) [98].

Commands (all `notify`-only, print/json-safe):

| command | meaning |
|---|---|
| `/live refresh` | forced catalog sync of all enabled channels; if new models appear compared to the last on-disk snapshot, reports `+N new models — they are already in /model` |
| `/live status` | per-provider tier, last sync vs `maxStalenessHours`, D7 quota lines, D16 reasoning level counts per provider |
| `/live off` | disable all `free-*` providers (persisted in overlay, immediate unregister) |
| `/live on` | re-enable, re-register, sync (also enables all G2 opt-in providers such as Infron; precondition shown in `/live status`) |
| `/live images on|off|status` | reveal/hide image/video-generation-only models (hidden by default; persisted in overlay) |
| `/live context-window on|off|status` | hide models below a context-window threshold from `/model` (default OFF; min 32768 tokens; persisted in overlay) |
| `/live provider` | list all providers with their effective enabled state |
| `/live provider <id>` | show effective enabled state of one provider (`on` / `off` / opt-in / globally disabled) |
| `/provider-on <id>` | PI-safe two-word form: enable a single provider (persisted in overlay, immediate re-register + stale sync so the catalog is primed; works when PI's input truncates past two words) |
| `/provider-off <id>` | PI-safe two-word form: disable a single provider (persisted in overlay, immediate re-register; works when PI's input truncates past two words) |

### New-model notifications

After any catalog refresh (`/live refresh` or automatic startup warm-up at `session_start`), the extension compares the model count in the snapshot before vs after the sync, against the last on-disk `catalog-snapshot.json`. If new models appeared, an `info` notification is emitted:

- at `/live refresh`: `+N new models — they are already in /model`
- at `session_start`: `new free models appeared in the catalog — run /reload for them to show in /model`

Reason: providers register once at extension load (`registerAll()`); the new snapshot only takes effect after `/reload` (re-registration). Users must run `/reload` after such a notification for the new models to appear in `/model`.

**Default state:** all `free-*` providers are **enabled by default** after installation — free models appear in `/model` right away, no `/live on` required. `/live off` persists `enabled: false` in the overlay, so the next start respects it until you run `/live on`.

### Per-provider enable/disable

If you don't have an API key for a particular provider (or simply don't want its models in `/model`), you can disable it individually without touching the others:

- `/live provider free-nim off` — hide just `free-nim` (persisted in overlay, takes effect immediately)
- `/live provider free-nim on` — bring it back
- `/live provider free-nim status` — check its effective state
- `/live provider` — list all providers with their current state

This is independent of `/live off|on` (which toggles *all* providers at once) and of the per-provider G2 opt-in logic. A provider disabled via `/live provider <id> off` is unregistered immediately and its models disappear from `/model`.

> **PI-safe forms:** PI reliably carries only the first two words of a command, so enable/disable a single provider via the two-word top-level commands `/provider-on <id>` and `/provider-off <id>` (command + id = exactly two words). They persist state in overlay, immediately re-register the provider, and `/provider-on <id>` also primes the catalog via a stale sync. Both share `setProviderState()` — identical effect to the removed `/live provider <id> on|off` branch. Autocompletion offers provider ids.

Image/video/audio/embedding/moderation/rerank-only models (dall-e, midjourney, stable-diffusion, flux, sora, veo, kling, TTS, embedding, moderation, rerank families and similar) are **hidden from `/model` by default** — Pi is a coding agent and needs text chat, not generation-only models. Detection trusts the adapter-reported `output` modality when present (any non-chat modality without `text` => hidden; reported `text` output is always kept), else falls back to model-id hints. Run `/live images on` to reveal them, `/live images off` to hide again, `/live images status` to see how many are hidden.

### Context-window minimum filter (D17)

Coding agents benefit from long context. Models whose reported context window is below a threshold can be hidden from `/model`:

- `/live context-window on` — sets `minContextWindow: 32768`; models with `contextWindow < 32768` (or `null`/unknown) are hidden from `/model`. Unknown-context models are **not** hidden (the provider simply didn't report).
- `/live context-window off` — clears the filter; all models shown.
- `/live context-window status` — shows whether the filter is ON/OFF and how many models are hidden.

Persisted in overlay (`overlay.minContextWindow`), per-provider override via `overlay.providers[].minContextWindow`.

## Model reasoning levels (D16)

Reasoning levels are defined **only from direct provider signals** — never guessed from model id/name (no `r1`, `qwen3`, `o1` heuristics).

| Source | `reasoning` value | Meaning |
|---|---|---|
| Provider says `reasoning_effort: high` | `{ level: "high", source: "reasoning_effort" }` | confirmed level |
| Provider declares `reasoning_effort` but gives no value | `{ level: "medium", source: "reasoning_effort" }` | model can think, level defaults to medium |
| Provider says `supports_thinking: true` | `{ level: "medium", source: "supports_thinking" }` | thinking confirmed, level defaults to medium |
| Provider says `supports_thinking: false` | `{ level: "none", source: "supports_thinking" }` | confirmed no reasoning |
| B-channel entry says `capabilities.reasoning: true` | `{ level: "medium", source: "capabilities.reasoning" }` | capability flag only, level defaults to medium |
| Vendor docs say "thinking enabled" | `{ level: "medium", source: "agnes-docs" | "gemini-docs" | "groq-docs-table" | "models-dev" | "gemini-api" | "static-table" }` | docs-confirmed thinking, level defaults to medium |
| Nothing reported | field absent (`undefined`) | data not available — not "confirmed no reasoning" |

Some models are confirmed by developers to support thinking even when the provider API is silent (listed in `lib/reasoning-overrides.ts`). These appear with `{ level: "medium", source: "reasoning-overrides (manual)" }`.

Current reasoning overrides include:

- **NVIDIA Nemotron 3.5 Super VL** (Kilo, Cline, NIM) — NVIDIA Model Card confirms configurable reasoning via `enable_thinking=True/False`.
- **DeepSeek deepseek-reasoner** — DeepSeek-R1 confirmed reasoning model.
- **Infron Qwen4 35B A3B Cyber (Free)** — Infron model page explicitly states "toggleable reasoning".
- **Infron Qwen4 35B A3B Uncensored (Free)** — Empirically confirmed via API test with `INFRON_API_KEY`: supports `reasoning.effort` parameter (xhigh/high/medium/low/off), returns `reasoning_content` and `reasoning_tokens` in usage.

Overlay `reasoningMinLevel` (`"low" | "medium" | "high" | "max"`) hides models **below** that level from `/model`. Models with an **unknown** reasoning level (provider did not report one) are **not** hidden — they are served as-is. Per-provider override via `overlay.providers[].reasoningMinLevel`.

`/live status` shows `[reasoning: N (high: 1, medium: 2, …)]` per provider.

## Max output tokens (`maxTokens`)

When a provider does not report `max_completion_tokens` / `output_token_limit` / `limit.output` (OpenRouter `/v1/models` omits it, Cline returns no limit fields, JS-rendered docs pages fail to load), Pi fell back to `8192`. A zero or missing limit causes Pi to truncate responses immediately — the "Response was truncated before completion" error. A manual override file `lib/max-tokens-overrides.ts` (`providerId/modelId` → `maxTokens`) takes effect after the provider value but before the fallback. The conservative fallback is now `32768` (raised from `8192` in 1.11.0) — enough for most non-reasoning models; reasoning models should carry an explicit override in `lib/max-tokens-overrides.ts`.

Models with an estimated (non-provider) limit carry the flag `maxTokensEstimated: true` in `/live status` so they can be identified and added to the overrides file with verified data. Current overrides:

```ts
// Cline — API silent, no limit fields [01]
"free-cline/cline-free/nemotron-3.5-super-vl": {
  maxTokens: 4096,
  source: "max-tokens-overrides (manual estimate; Cline API silent)",
},

// Kilo — API omits max_completion_tokens; confirmed via modelgrep [158]
"free-kilo/nvidia/nemotron-3.5-super-vl:free": {
  maxTokens: 131072,
  source: "modelgrep API max_output (nvidia/nemotron-3.5-super-vl:free) [158]",
},

// NVIDIA NIM — B-channel via modelgrep; confirmed via modelgrep [158]
"free-nim/nvidia/nemotron-3.5-super-vl:free": {
  maxTokens: 131072,
  source: "modelgrep API max_output (nvidia/nemotron-3.5-super-vl:free) [158]",
},
"free-nim/nvidia/nemotron-3.5-lightning:free": {
  maxTokens: 65536,
  source: "modelgrep API max_output (nvidia/nemotron-3.5-lightning:free) [158]",
},
"free-nim/nvidia/nemotron-3-ultra-550b-a55b:free": {
  maxTokens: 65536,
  source: "modelgrep API max_output (nvidia/nemotron-3-ultra-550b-a55b:free) [158]",
},
"free-nim/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free": {
  maxTokens: 65536,
  source: "modelgrep API max_output (nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free) [158]",
},

// Pollinations — API returns null; confirmed via modelgrep [158]
"free-pollinations/liquid/lfm-3-1.7b:free": {
  maxTokens: 8192,
  source: "modelgrep API max_output (liquid/lfm-3-1.7b:free) [158]",
},
"free-pollinations/recursive/flint-v1.1:free": {
  maxTokens: 235929,
  source: "modelgrep API max_output (recursive/flint-v1.1:free) [158]",
},
"free-pollinations/scaledown/toolcall:free": {
  maxTokens: 900000,
  source: "modelgrep API max_output (scaledown/toolcall:free) [158]",
},
"free-pollinations/z-ai/glm-5.3:free": {
  maxTokens: 943718,
  source: "modelgrep API max_output (z-ai/glm-5.3:free) [158]",
},

// Pollinations — API returns null; no live source found (unverified estimate)
"free-pollinations/openai/gpt-5.4-nano": {
  maxTokens: 8192,
  source: "max-tokens-overrides (estimate; Pollinations API returns null, no live source)",
},

// Pollinations — community models; limits observed via live API testing [135]
"free-pollinations/community/Brybod123/bryllm-qwen35-08b": {
  maxTokens: 131072,
  source: "Pollinations live API test (observed ~15k output at 131072 limit) [135]",
},
"free-pollinations/community/YoannDev90/vercel-nemotron-3.5-lightning:free": {
  maxTokens: 262144,
  source: "Pollinations live API test (observed ~26k output; modelgrep reports 262144 for base) [135][158]",
},
"free-pollinations/community/ZapGaming/llama3.1-8b-xturbo": {
  maxTokens: 65536,
  source: "Pollinations live API test (observed ~60k output at 65536 limit; upstream fails higher) [135]",
},
"free-pollinations/community/afanasevmylife/polyrouter": {
  maxTokens: 131072,
  source: "Pollinations live API test (observed ~17k output at 131072 limit) [135]",
},
"free-pollinations/community/Davizigjojo/blazerrouter": {
  maxTokens: 131072,
  source: "Pollinations live API test (observed ~7k output at 131072 limit) [135]",
},

// Infron — model pages verified via live check [137]
"free-infron/qwen/qwen4-35b-a3b-cyber:free": {
  maxTokens: 131072,
  source: "Infron model page max output (qwen/qwen4-35b-a3b-cyber:free) [137]",
},
"free-infron/qwen/qwen4-35b-a3b-uncensored:free": {
  maxTokens: 262144,
  source: "Infron model page max output (qwen/qwen4-35b-a3b-uncensored:free) [137]",
},

// OrcaRouter — catalog has max_completion_tokens for built-in routers
"free-orcarouter/orcarouter/pod": {
  maxTokens: 8192,
  source: "max-tokens-overrides (estimate; OrcaRouter built-in router, no limit in catalog)",
},
"free-orcarouter/orcarouter/free": {
  maxTokens: 8192,
  source: "max-tokens-overrides (estimate; OrcaRouter built-in router, no limit in catalog)",
},
"free-orcarouter/orcarouter/fusion": {
  maxTokens: 131072,
  source: "OrcaRouter catalog (orcarouter/fusion max_completion_tokens from upstream)",
},
"free-orcarouter/orcarouter/fusion-flash": {
  maxTokens: 65536,
  source: "OrcaRouter catalog (orcarouter/fusion-flash max_completion_tokens from upstream)",
},
"free-orcarouter/orcarouter/fusion-mini": {
  maxTokens: 131072,
  source: "OrcaRouter catalog (orcarouter/fusion-mini max_completion_tokens from upstream)",
},
"free-orcarouter/deepseek/deepseek-v4.1-flash-1214-free": {
  maxTokens: 384000,
  source: "DeepSeek API max_output_tokens (deepseek-v4.1-flash upstream) [44]",
},
"free-orcarouter/z-ai/glm-5.3-flash-free": {
  maxTokens: 943718,
  source: "modelgrep API max_output (z-ai/glm-5.3:free) [158]",
},

// OpenRouter — top_provider.max_completion_tokens now read by adapter
"free-openrouter/prime-intellect/intellect-4:free": {
  maxTokens: 131072,
  source: "OpenRouter API top_provider.max_completion_tokens (prime-intellect/intellect-4:free)",
},
```

## Vendors (profiles)

OpenRouter [85][134], Kilo AI Gateway `ai-gateway.kilo.ai/api/v1` [140][142] (D13 single host),
OpenCode [143] (G1 — C1 no-key POST check done 2026-12-26, free models are list-only), Agnes AI model docs [133], Groq docs HTML table [79][136],
Cline `recommended-models` [141], Infron G2 opt-in $5 [137],
Pollinations [135], NVIDIA NIM [86], Gemini AI Studio [89].

**No-key discovery (read-only, not inference):**
- modelgrep.com `free-modelgrep` — `catalog-only` profile; consumed as the primary B-channel source
  `GET https://modelgrep.com/api/v1/models?free=1` (60 RPM/IP, CORS-open, no key, metadata only).
  Feeds `free-nim`, `free-gemini`, and `free-deepseek` via B_CHANNEL_VENDOR_MAP [158]. The map is
  closed-world by design: it maps only vendors with a registered free-* provider
  (`nvidia* -> free-nim`, `google* -> free-gemini`, `deepseek* -> free-deepseek`); other feed
  vendors have no provider to serve them and are dropped.

**Inference routers requiring API key (opt-in, disabled by default, `/live on` to enable):**
- OrcaRouter `free-orcarouter` (orcarouter.ai) — catalog sync works without key, inference requires `ORCAROUTER_API_KEY`. Live check: HTTP 200 catalog without VPN; `POST /v1/chat/completions` returns `Invalid API key` without key. 5 built-in router models without `pricing` field confirmed (`orcarouter/pod`, `orcarouter/free`, `orcarouter/fusion`, `orcarouter/fusion-flash`, `orcarouter/fusion-mini`). Free status inferred from missing `pricing` field — not 100% verified.
  `optIn`, `c1Pending` (inference not verified without key); may require VPN from the Russian Federation; small quotas — test before relying.

## API keys

Most providers require an API key set as an environment variable before models can be called
(the catalog lists models regardless; actual requests fail with 401/403 without a key):

| Provider | Env var | Required? | Notes |
|---|---|---|---|
| `free-agnes` | `AGNES_API_KEY` | yes | — |
| `free-gemini` | `GOOGLE_API_KEY` | yes | Google AI Studio |
| `free-groq` | `GROQ_API_KEY` | yes | catalog parsed from docs HTML (no key needed for sync); key required for actual API calls |
| `free-infron` | `INFRON_API_KEY` | yes | G2 opt-in, $5 balance precondition [137] |
| `free-nim` | `NV_API_KEY` | yes | NVIDIA Developer Program (free, no card) [86] |
| `free-openrouter` | `OPENROUTER_API_KEY` | yes | — |
| `free-pollinations` | `POLLINATIONS_API_KEY` | yes | keyed lane; anonymous lane is display-only [135] |
| `free-kilo` | `KILO_API_KEY` | optional | works key-free with tighter limits |
| `free-opencode` | `OPENCODE_API_KEY` | optional | key-free layer exists but free models are gated [143]; **opt-in, off by default** |
| `free-cline` | — | — | not callable via API — visible in `/model` for discovery, calls return HTTP 403 [138][141] |
| `free-deepseek` | `DEEPSEEK_API_KEY` | yes | opt-in, one-time 5M free grant, no card until grant used [44] |
| `free-modelgrep` | — | no | read-only discovery catalog, NO inference [158] |
| `free-orcarouter` | `ORCAROUTER_API_KEY` | yes (for inference) | catalog sync works without key; inference requires key from orcarouter.ai dashboard; may need VPN from RF [150][165] |

No-key `chat/completions` inference is NOT relied upon: source [165] verified no working key-free
POST `/v1/chat/completions` endpoint exists as of late 2026. All `free-*` providers remain key-gated
for actual calls; no-key endpoints are discovery/metadata only.

Keys are set in Pi agent settings (`~/.pi/agent/settings.json` or project `.pi/settings.json`) or as system environment variables.

### NVIDIA NIM notes

`free-nim` discovers models through the B-channel (modelgrep/freellm), not by calling NVIDIA API directly.
A 404 like `Function '<id>': Not found for account '<...>'` means the model exists in the third-party
catalog but is not available for your NVIDIA account — pick another model from the list.

## Open item

**C1 (OpenCode no-key POST test):** DONE 2026-12-26 — user-approved test POST to
`https://opencode.ai/inference/openai/v1/chat/completions` (model `big-pickle`, from
models.dev free list [143]) returned HTTP 429 `FreeUsageLimitError`
("Free models work in OpenCode; subscribe to OpenCode Go to keep going"). Free models are
not callable key-free today -> tier flipped G0 -> G1 (data-only change,
`profiles/opencode.json`, no code) [143]. `/live status` no longer shows the
unverified-tier line for OpenCode.

## Recent changes

- **1.10.4:** Startup cleanup of `catalog-snapshot.json` — removes `providers` and `channels` entries for providers no longer present in the active profiles (e.g. `nararouter`, `teamorouter`, `freerouter`). Prevents "zombie" models from old versions appearing in `/model` after an extension update.
- **1.10.3:** OrcaRouter ships enabled by default (`optIn` removed). Agnes `catalog.auth` → `"bearer"` (empty catalog instead of HTTP 401 without key). `/live refresh` re-registers providers after sync so updated snapshot appears in `/model` without `/reload`. Startup overlay cleanup removes legacy `overlay.providers` entries for profiles no longer in code (e.g. `freerouter`, `nararouter`, `teamorouter`).
- **1.10.2:** Removed `/live provider <id> on|off` command — PI reliably carries only two words, so the 3–4 word form was unreliable. Kept PI-safe two-word forms `/provider-on <id>` and `/provider-off <id>` (both share `setProviderState()`). Added `modelsFor()` guard in `lib/engine.ts` so disabled providers never serve models even if Pi holds a stale registration. Engine now stores profiles for enabled-state lookup (`profilesForLookup`).
- **1.10.0:** Added `profiles/deepseek.json` — DeepSeek API (`api.deepseek.com/v1`), free tier 5M tokens for new users, no card required until grant is used [44]. Cline, Gemini, NVIDIA NIM flipped to opt-in (`optIn: true`) — Cline API calls return HTTP 403 "only available via Cline product surfaces" [138][141]; Gemini/NIM require API keys.
- **1.9.0:** Fixed "Response was truncated before completion" error — `lib/engine.ts` `toProviderModel()` now treats `maxTokens === 0` as missing and added `resolveMaxTokens()` with priority: provider value > manual override (`lib/max-tokens-overrides.ts`) > 8192 fallback. `adapters/openai-list.ts` now falls back to `top_provider.max_completion_tokens` for OpenRouter models. Added `lib/max-tokens-overrides.ts` with verified `maxTokens` values from modelgrep API [158] for Cline, Kilo, NIM, Pollinations and OpenRouter models.
- **1.8.10:** D16 revised — confirmed thinking capability now defaults to `level: "medium"` instead of `undefined` across all adapters (Kilo/OpenAI-list, Groq docs, Agnes docs, Gemini docs, OpenCode models-dev, B-channel/modelgrep). Added `lib/reasoning-overrides.ts` — static manual per-model overrides (`providerId/modelId` → level) that take highest priority. Nemotron 3.5 Super VL (Kilo and Cline) hardcoded to `medium` based on NVIDIA Model Card confirmation (`enable_thinking=True/False`). Models below `reasoningMinLevel` filter are still hidden; models with unknown level remain hidden when filter is active.
- **1.8.7:** fixed `isZero` in `adapters/openai-list.ts` — now handles zero price strings like `"0.000000"` (previously only `"0"` and `"0.0"`). OrcaRouter models with `pricing.request === "0.000000"` (deepseek-v4.1-flash-1214-free, glm-5.3-flash-free) now pass the `request-zero` free filter and appear in `/model`.
- **1.8.6:** fixed `profiles/orcarouter.json` — corrected `baseUrl` and `catalog.endpoint` from `https://orcarouter.ai` to `https://api.orcarouter.ai`; OrcaRouter API lives at `api.orcarouter.ai` (web site returns HTML 404 for API paths). This was the cause of 404 errors on `/v1/chat/completions` calls.
- **1.8.5:** fixed OrcaRouter free detection — removed `no-pricing` signal (caught non-free `oc-*` models), restored `router-builtin` requiring `router.builtin === true`, added `request-zero` signal for `pricing.request === "0"` models. `free-orcarouter` now detects exactly 7 free models (5 orcarouter built-in routers + deepseek-v4.1-flash-1214-free + glm-5.3-flash-free) instead of all 220 catalog models.
- **1.8.4:** fixed `profiles/orcarouter.json` — added `credential.env: ORCAROUTER_API_KEY`; live test confirmed `/v1/chat/completions` returns `Invalid API key` without a valid key (even with dummy key). Catalog sync works without key; inference requires key from orcarouter.ai dashboard.
- **1.8.3:** removed `free-teamorouter` provider — live price check confirms all `-free` models carry non-zero prices on TeamoRouter (e.g. DeepSeek Flash 1214 Free: Input $0.15 / Output $0.6; Gemini 4 Hydrogen Free: Input $1.5 / Output $7.5). Suffix `-free` is marketing, not actual free access. API returns `insufficient_balance` — provider requires payment. Profile `profiles/teamorouter.json` deleted.
- **1.8.2:** fixed OrcaRouter free detection — `router-builtin` signal now matches models without `pricing` field even when `router` object is absent; added `no-pricing` signal for models with no `pricing` at all. `free-orcarouter` profile gained `no-pricing` so its 5 built-in models pass the free filter.
- **1.8.1:** fixed `profiles/teamorouter.json` catalog endpoint — was `https://teamorouter.com/v1/models` (web frontend, returns HTML 404), corrected to `https://api.teamorouter.com/v1/models` (API, returns JSON). Leftover test `.bat` files removed. Version pinned as 1.8.1 across `package.json` / README / AGENTS.md / CHANGELOG; no tags, no GitHub releases — commits to `main` only per project policy.
- **1.8.0:** fixed `engine.atomicWriteJson` Windows `EPERM` fallback — `catalog-snapshot.json`, `overlay.json` and `quota-state.json` are never silently lost after sync when `rename` fails (file open / antivirus hold). `loadOverlay` now merges missing defaults from `DEFAULT_OVERLAY` into an existing `overlay.json` on load, so new settings reach existing users automatically. Opt-in providers (`free-infron`, `free-teamorouter`, `free-orcarouter`) are enabled by default after installation; an explicit `/live provider <id> off` still wins. Version pinned as 1.8.0 across `package.json` / README / AGENTS.md / CHANGELOG; no tags, no GitHub releases — commits to `main` only per project policy.
- **1.7.0:** startup catalog warm-up reworked to stale-while-revalidate — providers register immediately from `catalog-snapshot.json` (offline-safe, no network wait at boot); stale channels sync **concurrently** with a hard **8 s** deadline so a dead/slow endpoint no longer serial-blocks the rest; B-channel (modelgrep → NIM/Gemini) primed at startup; `session_start` joins the coalesced refresh instead of starting a competing sync; failures of single providers never wipe good snapshot data. Version pinned as 1.7.0 across `package.json` / README / AGENTS.md / CHANGELOG; no tags, no GitHub releases — commits to `main` only per project policy.
- **1.6.0:** removed `nararouter` (pay-as-you-go pricing confirmed, not free) and `freerouter` (HTTP 530, unreachable even with VPN from RF) — 100% non-free providers dropped; `teamorouter` free signal changed from `pricing.request` to `suffix:-free` (5 models: deepseek-flash-1214-free, deepseek-flash-free, deepseek-v4-flash-free, gemini-4-hydrogen-free, glm-5.3-flash-free); `orcarouter` free signal changed from `pricing.request` to `router-builtin` (5 built-in models: orcarouter/pod, orcarouter/free, orcarouter/fusion, orcarouter/fusion-flash, orcarouter/fusion-mini); `openai-list.ts` gains `router-builtin` signal handling; version pinned across `package.json` / README / AGENTS.md / CHANGELOG
- **1.5.0:** release line finalized for npm publish — full docs consistency refresh (structure tree, D16 source table, `/live` command matrix, OpenCode C1 status), version pinned across `package.json` / README / AGENTS.md / CHANGELOG
- **1.4.3:** `/live` subcommand dispatch fixed — `/live provider <id> <action>` and `/live images <sub>` now reach their branches (previously only bare forms worked); `lib/live-command.test.ts` handler tests; closed-world B-channel vendor mapping documented; shipped-file comments in English
- **1.4.2:** `isImageVideoOnly` trusts the reported `output` modality (D15 hiding now works for B-channel/modelgrep image/video-only models); `/live provider <id> on` primes the catalog via stale sync; `teamorouter` is key-gated via `TEAMO_API_KEY` (catalog `auth: bearer`); `gemini` profile validation fixed (`catalog.auth`); relative imports use explicit `.ts` extensions; adapter import smoke tests added

- `groq`: `auth` changed from `"none"` to `"bearer"`; engine skips catalog sync when no bearer key is configured (no more `HTTP 401` on sync)
- `pollinations`: dropped broken `?free=true&agent=true` query (API returned empty `data`); free models detected via `paid_only: false` with zero pricing
- `opencode`: `modelsdev-v2` adapter now requires both `cost.text.input.price === 0` AND `cost.text.output.price === 0` to mark a model free (D2 data rule — no hardcoded id exclusions). A corroborating `freeByName` flag is set when `"-free"` appears in id or name. Unknown/missing price => not free [143].
- `opencode`: adapter now parses `models.dev v2` `data` array (not just `models`)
- `nvidia-nim`: uses B-channel (modelgrep/freellm) only; no direct HTTP to NVIDIA API, since listing has no free flag [86]
- `infron`: free models detected via `price-zero` signal using `min_prompt_price`/`min_completion_price` flat fields (34 free models); requires `INFRON_API_KEY` + G2 $5 balance precondition [137]
- `cline`: register — syncs via `/live refresh` (cline-free/* section) [141]
- `/live on`: now enables all G2 opt-in providers (e.g. Infron) automatically; precondition shown in `/live status` [137]
- `images` subcommand added to `/live` (D15): image/video-generation-only models hidden by default via `overlay.showImageVideoModels`; `/live images on|off|status` toggles and persists it
- `engine.sync`: guarded against missing `catalog` / `freeFilter`; no `TypeError` on missing profile fields
- **D16 (1.3.0):** reasoning levels from provider signals only; `reasoningMinLevel` overlay filter; `/live status` reasoning counts
- `agnes-model-docs`: fixed model ID and context-window extraction from wiki.agnes-ai.com doc pages. The model id is now anchored to the «Model» label (`Model agnes-3.0-flash`) instead of the first stray backtick token on the page (nav/code examples/JSX tag names), which previously produced id `code`. Context window now reads `512K` immediately after the label instead of skipping to a later `65,536 tokens`. Free status and reasoning level parsing unchanged.
- **E2E on real Pi session:** verified — `/live refresh` syncs all enabled channels, `/model` surfaces free models from registered providers, `/live status` shows tier + quota lines per provider. Publish blocker cleared.
- **1.4.0:** new `/live provider <id> on|off|status` command — enable/disable individual free-* providers (e.g. hide those you have no API key for). State is persisted in overlay.json and survives restarts. Independent of `/live off|on` (all-providers toggle) and G2 opt-in logic. Autocompletion for provider ids added.



## Open tasks / verification needed

The following items were identified during the integration of modelgrep discovery and the four RU/CIS no-key routers. They are tracked here because they require live verification or code changes before the extension can fully rely on them.

### Verification pending (live API checks)

| Provider | Status | What to verify |
|---|---|---|
| free-modelgrep | OK HTTP 200, ?free=1 works | CLOSED: `m.capabilities.reasoning` treated as unknown D16 level with `source: "capabilities.reasoning"` (done, 1.4.2); B-channel vendor mapping is closed-world by design — `B_CHANNEL_VENDOR_MAP` maps only vendors with a registered provider (nvidia*/google*); unmapped vendors are intentionally dropped (no provider to serve them) |
| free-orcarouter | OK HTTP 200 catalog without VPN | 5 built-in router models without `pricing` field; inference requires `ORCAROUTER_API_KEY` ("Invalid API key" without key) |

### Code improvements (done in 1.4.2)

- D15: `isImageVideoOnly` now treats a reported `output` modality as the deciding signal (image/video without text => hidden, even with default text input; id hints only when no modality is reported) — B-channel/modelgrep generation-only models are actually hidden now.
- `/live provider <id> on` triggers `syncStale()` so a freshly enabled provider registers with a primed catalog; explicit per-provider `off` survives a global `/live on`; case-insensitive args; `provider status` lists all.
- `syncBChannel` 304: primary source not modified => fallback mirrors are no longer pulled; the previously known model count is reported (via `prevChannels`) instead of 0.
- `orcarouter`: `credential.env: ORCAROUTER_API_KEY` + catalog `auth: none`; inference requires key from orcarouter.ai dashboard.
- `gemini`: missing `catalog.auth` field added (profile was silently dropped by `validateProfile`).
- Relative imports in `index.ts` / adapters use explicit `.ts` extensions; `lib/adapters.test.ts` import smoke tests.

### Code improvements (done in 1.4.0)

- D15 B-channel modality: `syncBChannel` now passes `m.modality.output` into `toProviderModel`, so `flags.output` is set and D15 hides image/video-only modelgrep models from `/model` by default.
- Unit tests: `lib/bchannel.test.ts` covers the five new profiles (modelgrep catalog-only, four RU routers opt-in/opt-out) and `syncBChannel` provider mapping via `B_CHANNEL_VENDOR_MAP`.
- Profile validation: `loadProfiles` runs `validateProfile()` (required fields: `id`, `providerId`, `catalog.adapter`, etc.) with clear error messages — `index.ts`.
- Rate-limit caching: `syncBChannel` uses `bChannelEtagCache` (ETag/Last-Modified) with 304 handling to respect the 60 RPM/IP limit across repeated `/live refresh` — `lib/engine.ts`.
- README E2E line: generalized from "9/9 channels ok" to "syncs all enabled channels" to avoid a stale channel count.

### Publishing

Push only commits to main — no tags, no GitHub releases:

git push -u origin main

## Known limitations

- The `modelsdev-v2` adapter marks a model free only when both `cost.text.input.price === 0` AND `cost.text.output.price === 0`, plus a `freeByName` flag when `"-free"` appears in id or name. Even so, some providers may bill from your balance at request time (e.g. OpenCode returns HTTP 429 `FreeUsageLimitError` when the free tier is exhausted, or HTTP 402 "billed from your balance" for certain models marked free in the listing). The extension trusts the provider's catalog data for listing purposes; if a call fails with 402/429, switch to another model from the `free-*` catalog or top up the provider balance. There is no universal client-side way to distinguish "truly free" from "free in catalog only" without actually calling the model.
- Image/video hiding (D15) is heuristic: it trusts the adapter-reported `output` modality when present (image/video without text => hidden; reported text output is always kept), otherwise falls back to matching the model id against known generation families (dall-e, midjourney, stable-diffusion, flux, sora, veo, kling, …) **plus standalone `video` / `image` segments** (e.g. `agnes-video-2.5-flash`). If a model is misclassified, use `/live images on` to reveal it.
