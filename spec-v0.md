# spec-v0 — pi-free-catalog implementation spec

Implementation spec for the Pi coding-agent extension
`pi-free-catalog` (D14 name; supersedes D12's candidate
`pi-models-live`). Realizes D1-D14 as recorded in
arch-decisions.md; source pointers [NN] = sources/NN-*.
Docs discipline: English, ASCII; every figure carries units
and a source.

## 0. Scope (frozen by decisions — do not reopen)
- In-memory `registerProvider` + `refreshModels`, no
  `models.json` writes (D1) [115][116].
- Data profiles + typed adapters; adapters are data-only (D2).
- Shipped profiles + strict user overlay (D3).
- Sources B+A+C: modelgrep/freellm/freellms + vendor
  catalogs + dated snapshot (D4) [80][81][82].
- Tiers G0+G1 default, G2 (Infron) opt-in with $5
  precondition, G3 out (D5) [137].
- Remote-only; local endpoints out of scope, docs point to
  [90][148] (D6).
- Quota classes B: static + dynamic + 2 schema-only (D7).
- Event-driven, no timers (D8).
- List-only, no fallback/router in v0 (D9).
- State under the agent dir, 3 files + session audit (D10).
- Standalone, zero runtime deps, zero code copying (D11).
- `/live refresh|status|off|on`, notify-only (D12).
- Kilo: single documented host `ai-gateway.kilo.ai/api/v1`
  (D13) [140].
- Package name `pi-free-catalog` (D14).

Out of scope (recorded, not deferred-ambiguously): local
runtimes [90][148], auto-fallback, two-gateway routing
[83][84], models.json mirror (Q11 closed).

## 1. D2 — profile schema

### 1.1 Rules
- A provider's support unit = one JSON profile (data) + at most
  one optional adapter file (code). Adapters return plain data;
  they never call `registerProvider`, never write state (enforced
  by fixture tests, section 7).
- Registered provider ids carry the `free-` prefix and NEVER
  collide with a built-in provider id [97]:
  `free-openrouter`, `free-kilo`, `free-opencode`, `free-agnes`,
  `free-groq`, `free-cline` (not registered — catalog-only),
  `free-infron`, `free-pollinations`, `free-nim`, `free-gemini`.
- Profiles bundle with the package; versioned per release.
  User-writable adapters: v1+ (D2/D3).

### 1.2 Field reference
| field | type | required | meaning |
|---|---|---|---|
| `id` | string | yes | internal profile key |
| `providerId` | string | yes | `pi.registerProvider` name, `free-` prefixed |
| `name` | string | yes | display name |
| `role` | `register` \| `catalog-only` | yes | `catalog-only`: listed in `/live status`, never registered (D5, Cline [138][141]) |
| `tiers` | `("G0"\|"G1"\|"G2")[]` | yes | D5; G2 entries additionally need `optIn: true` |
| `optIn` | boolean | if G2 | ships disabled; enable via overlay after precondition is surfaced |
| `api` | string | for `register` | Pi api type, e.g. `openai-completions`, `google-generative-ai` (docs: custom-provider.md) |
| `baseUrl` | string | for `register` | chat-lane endpoint |
| `credential` | object | no | `{ env?, authJson?, optional }` — D5: G1 auto-enable when a key is detected; G0 lanes register without `apiKey` and rely on `credential` (C4 [112]) |
| `catalog` | object | yes | `{ adapter, endpoint, auth: "none"\|"bearer", query?, maxStalenessHours, rateLimitRpm?, extra? }` — D4 A-lane discovery; `adapter` = parser name |
| `freeFilter` | object | yes | `{ mode: "native"\|"static-table"\|"b-channel"\|"section", ... }` — how "free" is computed from the discovered catalog |
| `freeSignals` | string[] | for native/section | declarative class list (section 1.3) |
| `quotas` | object[] | no | D7: `{ class, ...class-specific fields }` |
| `preconditions` | object[] | no | `{ type: "g2-balance"\|"privacy-note"\|"note", ... }` — surfaced before first use (D5/D7) |
| `stability` | object | no | `{ sunset?: "YYYY-MM-DD" }` — e.g. Cline 2027-01-15 [141] |
| `c1Pending` | boolean | no | OpenCode tier decision waits on empirical check C1 [143] |
| `source` | string | yes | [NN] pointers; every figure must be traceable |

### 1.3 Free-signal classes (6, D2)
`price-zero`, `suffix:<s>` (e.g. `suffix:free`), `isFree`
(vendor bool), `catalog-section`, `external-static-table`,
`third-party-flag`, plus scope qualifiers `scope:per-ip` /
`scope:per-account` [80][85][133]-[143].
Sentinel handling: OpenRouter/Kilo `-1` prices = dynamic
router — EXCLUDE, not free [85][134].

### 1.4 Quota classes (10, D7)
Shipped: `none`, `precondition`, `reset-daily`,
`reset-rolling-24h`, `trial-drift`, `live-counter`,
`empirical-429`, `response-headers`.
Schema-only (no values published in v0): `reset-hourly`
(unverified [142]), `reset-monthly` (reserved).

### 1.5 Profile examples (10)

#### openrouter.json
```json
{
  "id": "openrouter",
  "providerId": "free-openrouter",
  "name": "OpenRouter",
  "role": "register",
  "tiers": ["G1"],
  "api": "openai-completions",
  "baseUrl": "https://openrouter.ai/api/v1",
  "credential": { "env": "OPENROUTER_API_KEY", "authJson": "openrouter", "optional": false },
  "catalog": {
    "adapter": "openai-list",
    "endpoint": "https://openrouter.ai/api/v1/models",
    "auth": "none",
    "query": "?limit=1000",
    "maxStalenessHours": 4
  },
  "freeFilter": { "mode": "native" },
  "freeSignals": ["price-zero", "suffix:free", "sentinel-exclude:-1"],
  "quotas": [
    {
      "class": "live-counter",
      "endpoint": "https://openrouter.ai/api/v1/key",
      "auth": "bearer",
      "fields": ["free_model_daily_requests"],
      "observed": { "limit": 1000, "unit": "req/day (UTC)", "source": "[134]" }
    }
  ],
  "source": "[85][134]"
}
```
Free = `pricing.prompt === "0" && pricing.completion === "0"`
or `id` ends with `:free`; `-1` sentinels excluded [85][134].
Free-tier limits: 20 req/min, 50 req/day (<$10 credits) or
1000 req/day [79].

#### kilo.json
```json
{
  "id": "kilo",
  "providerId": "free-kilo",
  "name": "Kilo AI Gateway",
  "role": "register",
  "tiers": ["G0", "G1"],
  "api": "openai-completions",
  "baseUrl": "https://ai-gateway.kilo.ai/api/v1",
  "credential": { "env": "KILO_API_KEY", "authJson": "kilo", "optional": true },
  "catalog": {
    "adapter": "openai-list",
    "endpoint": "https://ai-gateway.kilo.ai/api/v1/models",
    "auth": "none",
    "maxStalenessHours": 4,
    "extra": {
      "freeFlags": ["isFree"],
      "contextField": "context_length",
      "maxTokensField": "max_completion_tokens",
      "paramsField": "supported_parameters",
      "privacyField": "mayTrainOnYourPrompts"
    }
  },
  "freeFilter": { "mode": "native" },
  "freeSignals": ["price-zero", "suffix:free", "isFree", "scope:per-ip", "scope:per-account"],
  "quotas": [
    { "class": "empirical-429", "noRetryHeader": "x-should-retry", "errorCodes": ["rate_limit_exceeded", "PROMOTION_MODEL_LIMIT_REACHED"] }
  ],
  "preconditions": [
    { "type": "privacy-note", "field": "mayTrainOnYourPrompts", "display": "Kilo free set: prompts may be used for training" }
  ],
  "source": "[140][142] (D13: single host)"
}
```
Numeric free-model limits are UNPUBLISHED; the "200
req/hour/IP" figure is third-party only and must NOT be
shipped as fact — display observed 429s only [142].

#### opencode.json
```json
{
  "id": "opencode",
  "providerId": "free-opencode",
  "name": "OpenCode",
  "role": "register",
  "tiers": ["G0"],
  "c1Pending": true,
  "api": "openai-completions",
  "baseUrl": "https://opencode.ai/inference/openai/v1",
  "credential": { "env": "OPENCODE_API_KEY", "authJson": "opencode", "optional": true },
  "catalog": {
    "adapter": "modelsdev-v2",
    "endpoint": "https://opencode.ai/inference/v1/models",
    "auth": "none",
    "maxStalenessHours": 4,
    "extra": { "freeCostPath": "cost.text.input.price" }
  },
  "freeFilter": { "mode": "native" },
  "freeSignals": ["price-zero"],
  "quotas": [ { "class": "none" } ],
  "source": "[143]"
}
```
Catalog = models.dev v2 entries; free =
`cost.text.input.price == 0` (170-model OpenCode page; free
samples `beam-free`, `big-pickle`,
`deepseek-v4.1-flash-free`, `glm-5-free` [143]). Tiers:
ships `G0`; C1 (no-key POST test) may demote to G1 — data-only
change, no code.

#### agnes.json
```json
{
  "id": "agnes",
  "providerId": "free-agnes",
  "name": "Agnes AI",
  "role": "register",
  "tiers": ["G1"],
  "api": "openai-completions",
  "baseUrl": "https://apihub.agnes-ai.com/v1",
  "credential": { "env": "AGNES_API_KEY", "authJson": "agnes", "optional": false },
  "catalog": {
    "adapter": "openai-list",
    "endpoint": "https://apihub.agnes-ai.com/v1/models",
    "auth": "bearer",
    "maxStalenessHours": 4
  },
  "freeFilter": {
    "mode": "static-table",
    "endpoint": "https://wiki.agnes-ai.com/en/docs/pricing",
    "tableColumns": ["model", "list", "angel-user-trial"],
    "freeColumn": "angel-user-trial"
  },
  "freeSignals": ["external-static-table"],
  "quotas": [ { "class": "trial-drift", "recheck": "on-every-sync" } ],
  "preconditions": [
    { "type": "note", "display": "Agent Plan usage bills at LIST price, not trial (default plan only) [C3]" }
  ],
  "source": "[133] + C3 (wiki pricing page is the table source)"
}
```
Free = trial column $0 across all three billing items;
current set (C3): `agnes-3.0-flash` ($0/M all items),
`agnes-image-2.0/2.1/2.5-flash` (all resolution tiers $0)
[133]. Trial prices are time-limited: recheck on every catalog
sync (trial-drift) [133].

#### groq.json
```json
{
  "id": "groq",
  "providerId": "free-groq",
  "name": "Groq",
  "role": "register",
  "tiers": ["G1"],
  "api": "openai-completions",
  "baseUrl": "https://api.groq.com/openai/v1",
  "credential": { "env": "GROQ_API_KEY", "authJson": "groq", "optional": false },
  "catalog": {
    "adapter": "openai-list",
    "endpoint": "https://api.groq.com/openai/v1/models",
    "auth": "none",
    "maxStalenessHours": 24
  },
  "freeFilter": {
    "mode": "static-table",
    "endpoint": "https://console.groq.com/docs/models (docs price table)",
    "note": "historical Llama free models now ContactSales"
  },
  "freeSignals": ["external-static-table"],
  "quotas": [ { "class": "response-headers" } ],
  "stability": { "drift": "free set currently empty [136]" },
  "source": "[79][136]"
}
```
`/v1/models` returns NO pricing fields [79]; live model-id
discovery only; free set = static docs table (currently
ContactSales, i.e. empty [136]). Status line must say "no free
set" rather than hide the provider.

#### cline.json
```json
{
  "id": "cline",
  "providerId": "free-cline",
  "name": "Cline",
  "role": "catalog-only",
  "tiers": ["G1"],
  "catalog": {
    "adapter": "cline-sections",
    "endpoint": "https://api.cline.bot/api/v1/ai/cline/recommended-models",
    "auth": "none",
    "maxStalenessHours": 168
  },
  "freeFilter": { "mode": "section", "section": "free", "idPrefix": "cline-free/" },
  "freeSignals": ["catalog-section"],
  "quotas": [ { "class": "none" } ],
  "stability": { "sunset": "2027-01-15" },
  "preconditions": [
    { "type": "note", "display": "Free Cline models are IDE/CLI-only, not callable via API; Replit transition ends 2027-01-15" }
  ],
  "source": "[138][141]"
}
```
Engine: poll the `recommended`/`free` sections for
catalog-only listing in `/live status`; NEVER build
`registerProvider` entries (D5 [138][141]).

#### infron.json
```json
{
  "id": "infron",
  "providerId": "free-infron",
  "name": "Infron",
  "role": "register",
  "tiers": ["G2"],
  "optIn": true,
  "api": "openai-completions",
  "baseUrl": "https://llm.onerouter.pro/v1",
  "credential": { "env": "INFRON_API_KEY", "authJson": "infron", "optional": false },
  "catalog": {
    "adapter": "openai-list",
    "endpoint": "https://llm.onerouter.pro/v1/models",
    "auth": "bearer",
    "maxStalenessHours": 24
  },
  "freeFilter": { "mode": "native" },
  "freeSignals": ["suffix:free"],
  "quotas": [
    { "class": "reset-daily", "limit": 1000, "unit": "req/day/team", "resetUtc": "00:00" }
  ],
  "preconditions": [
    { "type": "g2-balance", "minBalanceUsd": 5, "consumed": false, "surface": "before-first-use" }
  ],
  "source": "[137]"
}
```
Ships disabled (G2, opt-in, D5): `$5 balance precondition`
must be surfaced before first use [137].

#### pollinations.json
```json
{
  "id": "pollinations",
  "providerId": "free-pollinations",
  "name": "Pollinations",
  "role": "register",
  "tiers": ["G1"],
  "api": "openai-completions",
  "baseUrl": "https://gen.pollinations.ai/v1",
  "credential": { "env": "POLLINATIONS_API_KEY", "authJson": "pollinations", "optional": false },
  "catalog": {
    "adapter": "openai-list",
    "endpoint": "https://gen.pollinations.ai/v1/models",
    "auth": "bearer",
    "query": "?free=true&agent=true",
    "maxStalenessHours": 24,
    "extra": { "rateLimitField": "per_user_rpm" }
  },
  "freeFilter": { "mode": "native" },
  "freeSignals": ["price-zero", "suffix:free"],
  "quotas": [
    { "class": "reset-rolling-24h", "limit": 2000, "unit": "req/24h/account" },
    { "class": "none", "note": "keyed lane: 20 RPM per user [135]" }
  ],
  "preconditions": [
    { "type": "note", "display": "No-key lane (text.pollinations.ai): 2 anonymous models, 100 text replies/day/IP, HTTP 413 on agent payloads >16,000 chars — display-only, not registered [135]" }
  ],
  "source": "[135]"
}
```

#### nvidia-nim.json
```json
{
  "id": "nvidia-nim",
  "providerId": "free-nim",
  "name": "NVIDIA NIM",
  "role": "register",
  "tiers": ["G1"],
  "api": "openai-completions",
  "baseUrl": "https://integrate.api.nvidia.com/v1",
  "credential": { "env": "NV_API_KEY", "authJson": "nvidia", "optional": false },
  "catalog": {
    "adapter": "openai-list",
    "endpoint": "https://integrate.api.nvidia.com/v1/models",
    "auth": "none",
    "maxStalenessHours": 168
  },
  "freeFilter": { "mode": "b-channel" },
  "freeSignals": ["third-party-flag"],
  "quotas": [ { "class": "none", "note": "unpublished; observed ~40 RPM for some models; no daily token cap [86]" } ],
  "preconditions": [
    { "type": "note", "display": "NVIDIA Developer Program registration required (free, no card) [86]" }
  ],
  "source": "[86]"
}
```
`/v1/models` lists with no key but carries NO free flag [86] —
free set comes from the B channel (modelgrep/freellms entries,
third-party-flag class).

#### gemini.json
```json
{
  "id": "gemini",
  "providerId": "free-gemini",
  "name": "Google Gemini (AI Studio)",
  "role": "register",
  "tiers": ["G1"],
  "api": "google-generative-ai",
  "baseUrl": "https://generativelanguage.googleapis.com",
  "credential": { "env": "GOOGLE_API_KEY", "authJson": "google", "optional": false },
  "catalog": {
    "adapter": "b-channel",
    "endpoint": null,
    "maxStalenessHours": 168,
    "note": "GET /v1beta/models returns 403 without a key and has no pricing fields [89] — discovery via B channel"
  },
  "freeFilter": { "mode": "b-channel" },
  "freeSignals": ["third-party-flag"],
  "quotas": [ { "class": "none", "note": "free-tier e.g. Gemini Flash 10 req/min, 20 req/day, 250K tokens/min [44]" } ],
  "preconditions": [
    { "type": "privacy-note", "display": "Free-tier prompts may be used to improve Google products [44]" }
  ],
  "source": "[89][44]"
}
```

## 2. B channel (engine, not a profile)
D4 primary third-party source with mutual fallbacks:
- primary: modelgrep `GET https://modelgrep.com/api/v1/models?free=1`
  — 300+ models, hourly refresh, client-side cap 60 req/min/IP
  [80].
- fallback 1: freellm.net GitHub `status.json` — 297+ free APIs /
  21 providers, daily sync [81].
- fallback 2: freellms `data/*.json` — 330 APIs / 29 providers,
  daily sync [82].
Output entries carry `third-party-flag` free provenance and are
mapped by the engine's standard B-channel mapper (no adapter
file). Consumers: `free-nim`, `free-gemini`, plus cross-check
of `free-groq` static table (D7 integrity).

## 3. D10 — file layout
Base dir: `<agent-dir>/extensions/pi-free-catalog/` where
agent-dir = `$PI_CODING_AGENT_DIR`, default
`~/.pi/agent` (Windows: `C:\Users\<user>\.pi\agent`) [64].
All writes: atomic tmp+rename, `schemaVersion` per file (D10).

```
pi-free-catalog/                 (installed package)
  index.ts                        factory: load, register, events, commands
  package.json                    pi manifest, zero dependencies (D11)
  profiles/*.json                 the 10 profiles (section 1.5)
  adapters/*.ts                   openai-list, modelsdev-v2,
                                  static-table, cline-sections,
                                  429-observer (data-only, D2)
  fixtures/*.json|*.md            test fixtures (section 7)
  test/*.test.ts                  node --test suites (zero deps, D11)
  snapshot-2026-12-25.json        bundled dated snapshot (D1: offline
                                  startup source, refreshed into the
                                  agent-dir copy after every sync)

<agent-dir>/extensions/pi-free-catalog/   (runtime, D10)
  overlay.json                    D3 user overlay (user-rw):
    {
      "schemaVersion": 1,
      "enabled": true,
      "providers": {
        "infron": { "enabled": false },
        "kilo":   { "credentialSource": "env", "showQuotas": true,
                    "pollOverrideHours": 8, "hideUnverified": false }
      }
    }
  catalog-snapshot.json           {
    "schemaVersion": 1,
    "fetchedAt": "<ISO 8601 UTC>",
    "channels": { "<channel>": { "ok": true, "models": 214, "at": "..." } },
    "providers": { "free-kilo": [ <ProviderModelConfig + flags> ] }
  }
  quota-state.json                {
    "schemaVersion": 1,
    "lastSync": { "<channel>": "<ISO>" },
    "liveCounters": { "free-openrouter": { "used": 623, "limit": 1000,
      "unit": "req/day (UTC)", "checkedAt": "..." } },
    "empirical429": { "free-kilo": { "scope": "per-ip",
      "observedAt": "...", "shouldRetry": false,
      "code": "PROMOTION_MODEL_LIMIT_REACHED" } },
    "trialDrift": { "free-agnes": { "expected": {}, "actual": {},
      "drifted": false, "checkedAt": "..." } },
    "lastHeaders": { "free-groq": { "x-ratelimit-remaining-requests": 12,
      "observedAt": "..." } }
  }
```
Session audit (D10): `pi.appendEntry("free-models-sync", data)`
for sync results, 429 events, trial-drift results; reconstructed
on `session_start` via `ctx.sessionManager.getEntries()` [91].
The extension writes NOTHING to `models.json`/`auth.json`
(D1/D5); keys are read only through documented channels
[97][112].

## 4. D8 — triggers and polling hygiene

### 4.1 Trigger table (event-driven only, no timers)
| trigger | action | may block? |
|---|---|---|
| extension factory (async) | read overlay + snapshot + profiles → `registerProvider` per enabled profile with `refreshModels`; zero network (bundled snapshot + agent-dir snapshot, D1) | blocks startup only via Pi's own await of the factory — keep it local-only [116] |
| `session_start` | fire-and-forget `syncStaleChannels()`: any channel with age > its `maxStalenessHours` → background sync | no |
| `model_select` | if `event.model.provider` starts with `free-` and its channel is stale → background sync | no |
| `before_provider_request` | if the request provider is ours and channel age > `maxStalenessHours` → background sync; the call itself proceeds on the current payload | NEVER |
| `agent_settled` | idle sweep: retry failed channels outside cooldown | no |
| `/live refresh` | forced full sync (D8 user trigger) | user-initiated |
| `refreshModels(ctx)` (Pi) | serve the in-memory cache for this provider; NO network; returned list REPLACES the provider's models (replacement semantics [116]) | no |
| `session_shutdown` | audit flush (`appendEntry`); no resources to close (D8: no timers) | no |

### 4.2 Hygiene (mandatory, every HTTP code path)
1. Order of retry waits: `Retry-After` (seconds) →
   `X-RateLimit-Reset` → bounded exponential backoff
   1s/2s/4s/8s, cap 30 s, jitter, max 3 retries [92].
2. HTTP 402 (credit/budget exhaustion): NEVER auto-retry [79].
3. `x-should-retry: false` → do not retry even if
   `Retry-After` is present (Kilo 429 convention [142]); record
   the empirical-429 observation instead.
4. HTTP 429 on a `empirical-429` channel: store the observed
   ceiling/scope in `quota-state.json`; channel cooldown
   (first: 60 s floor, 1 h cap); no numeric limit is invented
   [142].
5. modelgrep channel: client-side throttle 60 req/min/IP [80]
   (hourly sync = 1 req/h ≈ 0.017 RPM — inside budget [87]).
6. Every `fetch` takes an `AbortSignal` (Pi `ctx.signal` or a
   dedicated controller with a 30 s deadline).

## 5. D12 — `/live` commands (package `pi-free-catalog`, D14)
One command, `live`, with subargs `refresh|status|off|on`
(`getArgumentCompletions`). Notify-only: no `select`/`confirm`/
`input`; `ctx.ui.notify` is safe in tui/rpc and a no-op in
print/json [117].

- `/live refresh` — forced sync of all enabled channels. Notify:
  per-channel `ok/fail + model count + channel age`, e.g.
  "pi-free-catalog: 5/6 ok — openrouter 214 free, kilo 37 free,
  modelgrep ok (18m), groq no-free-set [136]".
- `/live status` — multiline notify, one block per provider:
  tier, last sync + freshness vs `maxStalenessHours`, D7 quota
  lines (section 6), preconditions (G2 $5 [137]; Agnes Agent-Plan
  note [C3]), sunset warning (Cline 2027-01-15 [141]), and a
  "C1 pending: OpenCode tier unverified" line while
  `c1Pending` is set.
- `/live off` — write overlay `enabled:false`, then
  `pi.unregisterProvider(name)` for every registered
  `free-*` provider (immediate, no `/reload` needed [docs:
  extensions]). If the active model's provider is one of ours:
  first line of the notify = warning "active model belongs to
  a disabled provider — switch via /model" (D12 edge case).
- `/live on` — overlay `enabled:true`, re-register + sync,
  notify with counts.
Global `enabled` lives in the D10 overlay file; `/live off`
therefore persists across sessions (D10), not just in memory.

## 6. D7 — quota display (`/live status` line formats)
Provider-side counters are authoritative: display, never
guess (D7). Lines (units + source, per project discipline):
| class | line |
|---|---|
| `none` | "(no published limits)" or profile `note` |
| `precondition` | "Infron: G2 opt-in — >= $5 balance required (not consumed) [137]" |
| `reset-daily` | "1,000 req/day/team, reset 00:00 UTC [137]" |
| `reset-rolling-24h` | "2,000 req/24h per account, 20 RPM keyed [135]" |
| `trial-drift` | "Agnes trial: agnes-3.0-flash $0/M, re-checked <date>; drifted=false [133]" |
| `live-counter` | "OpenRouter free: 623/1000 req used today (UTC day) [134]" |
| `empirical-429` | "Kilo: last observed 429 per-IP, x-should-retry:false [142]" |
| `response-headers` | "Groq: last observed limits headers 30 RPM / 1,000 RPD; free set: none (ContactSales) [136]" |
| `reset-hourly` / `reset-monthly` | schema-only: field present in profile, NO value line in v0 [142] |
Unverified third-party figures (Kilo "200 req/hour/IP") are
excluded from display [142]. `showQuotas: false` in the overlay
hides all class lines but preconditions (D3).

## 7. Fixture test plan (zero-dep: `node --test` + `node:assert`)

### 7.1 Adapters (D2's three custom + two standard parsers)
1. `static-table` — fixtures: `agnes-wiki-table.md` (list vs
   Angel-User-Trial columns; free set per C3: `agnes-3.0-flash`
   $0/M + 3 image-flash models) and `agnes-wiki-table.html` (the
   same table in real HTML page structure — integration test for
   `htmlTableToLines` extraction); `groq-docs-table.md`
   (ContactSales rows → empty free set [136]). Tests: Markdown
   table parse → `{model, prices[]}`; free = $0 on ALL billing
   items; price 0→>0 between runs → `trialDrift.drifted=true`
   event (D7); `ContactSales`/non-numeric → excluded, not free.
   HTML table → same free set (integration).
2. `cline-sections` — fixture `cline-recommended.json` (4
   sections). Tests: only the `free` section yields models
   (`cline-free/*` ids [141]); `role: "catalog-only"` → engine
   test asserts zero `registerProvider` calls for this profile
   (spied `pi` stub); `stability.sunset` < today+30d → warning
   line [141].
3. `429-observer` — fixture `kilo-429.json` (HTTP 429 body:
   `error_type: rate_limit_exceeded`, anonymous
   `error.code: PROMOTION_MODEL_LIMIT_REACHED`, response header
   `x-should-retry: false` [142]). Tests: produces exactly one
   state record `{provider, scope, code, shouldRetry:false, at}`;
   no retry is scheduled; "200 req/hour" never appears in
   output [142].
4. `openai-list` (standard) — fixtures: `kilo-models.json`
   (`isFree`, all-zero `pricing`, `-1` sentinel on
   `kilo-auto/efficient`, `context_length`,
   `max_completion_tokens`, `supported_parameters`,
   `mayTrainOnYourPrompts` [140][C2]), `openrouter-models.json`
   (`pricing "0"`/`:free`/`-1` sentinel [85][134]),
   `groq-models.json` (no pricing fields [79]),
   `pollinations-models.json` (`per_user_rpm`, `?free=true`
   [135]), `nim-models.json` (no free flag [86]).
5. `modelsdev-v2` (standard) — fixture `opencode-models.json`
   (models.dev v2 entries; free = `cost.text.input.price == 0`,
   samples `beam-free`, `big-pickle`, `deepseek-v4.1-flash-free`,
   `glm-5-free` [143]).

### 7.2 Engine tests
6. Mapping: catalog entry → `ProviderModelConfig` required
   fields `id, name, input, cost, contextWindow, maxTokens,
   reasoning` [119]; `cost` = USD per 1M tokens, all zero for
   free models [97]; B-channel `third-party-flag` mapping
   (nim/gemini entries).
7. Snapshot round-trip: write `catalog-snapshot.json` → read
   back → offline boot registers N models with ZERO network
   calls (fetch stub asserts 0 calls) — D1 offline startup.
8. Overlay merge: shipped defaults + overlay
   `{enabled, credentialSource, showQuotas, pollOverrideHours,
   hideUnverified}` (D3); `optIn` G2 stays disabled without
   overlay `enabled: true` (D5 [137]).
9. Hygiene matrix (fetch stub): 429+`Retry-After` → one wait,
   then fail-cooldown; 402 → no retry; `x-should-retry: false`
   → no retry even with `Retry-After`; modelgrep throttle: 60
   requests in a 60 s window → 60 pass, 61st deferred [80]
   [79][142].
10. D2 contract: run every adapter in a sandbox where
    `node:fs` writes and global `registerProvider` are spied —
    assert pure data in/out, zero side effects (the enforced
    adapter contract, D2).

Run: `node --test pi-free-catalog/test/` (Node built-in test
runner; D11: no npm deps — no mocha/vitest, no typebox import
in adapters; profiles are validated by a tiny built-in checker).

## 8. Open item carried into v0
C1 (OpenCode no-key POST) — DONE 2026-12-26 (user-approved). Single no-key POST to
https://opencode.ai/inference/openai/v1/chat/completions with model `big-pickle`
(cost.text.input.price == 0, models.dev free list [143]) returned HTTP 429
`FreeUsageLimitError` — free models not callable key-free today. Tier flipped G0 ->
G1 in profiles/opencode.json (`c1Pending: false`, `tiers: ["G1"]`), no code change
[143]. `/live status` no longer shows the unverified-tier line for OpenCode.
