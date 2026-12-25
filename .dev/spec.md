# spec-v0 — pi-free-catalog implementation spec

Working copy mirroring `spec-v0.md` (root file left untouched per migration scope).
Source: `spec-v0.md` in the package root.

## 0. Scope (frozen by decisions — do not reopen)

- In-memory `registerProvider` + `refreshModels`, no `models.json` writes (D1) [115][116].
- Data profiles + typed adapters; adapters are data-only (D2).
- Shipped profiles + strict user overlay (D3).
- Sources B+A+C: modelgrep/freellm/freellms + vendor catalogs + dated snapshot (D4) [80][81][82].
- Tiers G0+G1 default, G2 (Infron) opt-in with $5 precondition, G3 out (D5) [137].
- Remote-only; local endpoints out of scope, docs point to [90][148] (D6).
- Quota classes B: static + dynamic + 2 schema-only (D7).
- Event-driven, no timers (D8).
- List-only, no fallback/router in v0 (D9).
- State under the agent dir, 3 files + session audit (D10).
- Standalone, zero runtime deps, zero code copying (D11).
- `/live refresh|status|off|on`, notify-only (D12).
- Kilo: single documented host `ai-gateway.kilo.ai/api/v1` (D13) [140].
- Package name `pi-free-catalog` (D14).

Out of scope (recorded, not deferred-ambiguously): local runtimes [90][148],
auto-fallback, two-gateway routing [83][84], models.json mirror (Q11 closed).

## 1. D2 — profile schema

### 1.1 Rules

- A provider's support unit = one JSON profile (data) + at most one optional adapter file
  (code). Adapters return plain data; they never call `registerProvider`, never write
  state (enforced by fixture tests, section 7).
- Registered provider ids carry the `free-` prefix and NEVER collide with a built-in
  provider id [97]: `free-openrouter`, `free-kilo`, `free-opencode`, `free-agnes`,
  `free-groq`, `free-cline` (not registered — catalog-only), `free-infron`,
  `free-pollinations`, `free-nim`, `free-gemini`.
- Profiles bundle with the package; versioned per release. User-writable adapters: v1+
  (D2/D3).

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

`price-zero`, `suffix:` (e.g. `suffix:free`), `isFree` (vendor bool),
`catalog-section`, `external-static-table`, `third-party-flag`, plus scope qualifiers
`scope:per-ip` / `scope:per-account` [80][85][133]-[143].
Sentinel handling: OpenRouter/Kilo `-1` prices = dynamic router — EXCLUDE, not free
[85][134].

### 1.4 Quota classes (10, D7)

Shipped: `none`, `precondition`, `reset-daily`, `reset-rolling-24h`, `trial-drift`,
`live-counter`, `empirical-429`, `response-headers`.
Schema-only (no values published in v0): `reset-hourly` (unverified [142]),
`reset-monthly` (reserved).

### 1.5 Profile examples (10)

openrouter.json — Free = `pricing.prompt === "0" && pricing.completion === "0"` or `id`
ends with `:free`; `-1` sentinels excluded [85][134]. Free-tier limits: 20 req/min,
50 req/day (<$10 credits) or 1000 req/day [79].

kilo.json — Numeric free-model limits are UNPUBLISHED; the "200 req/hour/IP" figure is
third-party only and must NOT be shipped as fact — display observed 429s only [142].

opencode.json — Catalog = models.dev v2 entries; free = `cost.text.input.price == 0`
(170-model OpenCode page; free samples `beam-free`, `big-pickle`, `deepseek-v4.1-flash-free`,
`glm-5-free` [143]). Tiers: ships `G0`; C1 may demote to G1 — data-only change, no code.

agnes.json — Free = trial column $0 across all three billing items; current set (C3):
`agnes-3.0-flash` ($0/M all items), `agnes-image-2.0/2.1/2.5-flash` (all resolution
tiers $0) [133]. Trial prices are time-limited: recheck on every catalog sync
(trial-drift) [133].

groq.json — `/v1/models` returns NO pricing fields [79]; live model-id discovery only;
free set = static docs table (currently ContactSales, i.e. empty [136]). Status line
must say "no free set" rather than hide the provider.

cline.json — Engine: poll the `recommended`/`free` sections for catalog-only listing in
`/live status`; NEVER build `registerProvider` entries (D5 [138][141]).

infron.json — Ships disabled (G2, opt-in, D5): `$5 balance precondition` must be
surfaced before first use [137].

pollinations.json — No-key lane (text.pollinations.ai): 2 anonymous models, 100 text
replies/day/IP, HTTP 413 on agent payloads >16,000 chars — display-only, not
registered [135].

nvidia-nim.json — `/v1/models` lists with no key but carries NO free flag [86] — free
set comes from the B channel (modelgrep/freellms entries, third-party-flag class).

gemini.json — `GET /v1beta/models` returns 403 without a key and has no pricing fields
[89] — discovery via B channel.

## 2. B channel (engine, not a profile)

D4 primary third-party source with mutual fallbacks:
- primary: modelgrep `GET https://modelgrep.com/api/v1/models?free=1` — 300+ models,
  hourly refresh, client-side cap 60 req/min/IP [80].
- fallback 1: freellm.net GitHub `status.json` — 297+ free APIs / 21 providers, daily
  sync [81].
- fallback 2: freellms `data/*.json` — 330 APIs / 29 providers, daily sync [82].
Output entries carry `third-party-flag` free provenance and are mapped by the engine's
standard B-channel mapper (no adapter file). Consumers: `free-nim`, `free-gemini`,
plus cross-check of `free-groq` static table (D7 integrity).

## 3. D10 — file layout

Base dir: `<agent-dir>/extensions/pi-free-catalog/` where agent-dir = `$PI_CODING_AGENT_DIR`,
default `~/.pi/agent` (Windows: `C:\Users\<user>\.pi\agent`) [64].
All writes: atomic tmp+rename, `schemaVersion` per file (D10).

Runtime files under the agent dir: `overlay.json`, `catalog-snapshot.json`,
`quota-state.json`. Session audit: `pi.appendEntry("free-models-sync", data)`.
The extension writes NOTHING to `models.json`/`auth.json` (D1/D5); keys are read only
through documented channels [97][112].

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

1. Order of retry waits: `Retry-After` (seconds) → `X-RateLimit-Reset` → bounded exponential
   backoff 1s/2s/4s/8s, cap 30 s, jitter, max 3 retries [92].
2. HTTP 402 (credit/budget exhaustion): NEVER auto-retry [79].
3. `x-should-retry: false` → do not retry even if `Retry-After` is present (Kilo 429
   convention [142]); record the empirical-429 observation instead.
4. HTTP 429 on a `empirical-429` channel: store the observed ceiling/scope in
   `quota-state.json`; channel cooldown (first: 60 s floor, 1 h cap); no numeric limit is
   invented [142].
5. modelgrep channel: client-side throttle 60 req/min/IP [80] (hourly sync = 1 req/h ≈
   0.017 RPM — inside budget [87]).
6. Every `fetch` takes an `AbortSignal` (Pi `ctx.signal` or a dedicated controller with a
   30 s deadline).

## 5. D12 — `/live` commands

One command, `live`, with subargs `refresh|status|off|on` (`getArgumentCompletions`).
Notify-only: no `select`/`confirm`/`input`; `ctx.ui.notify` is safe in tui/rpc and a
no-op in print/json [117].

- `/live refresh` — forced sync of all enabled channels. Notify: per-channel `ok/fail +
  model count + channel age`.
- `/live status` — multiline notify, one block per provider: tier, last sync +
  freshness vs `maxStalenessHours`, D7 quota lines (section 6), preconditions (G2 $5
  [137]; Agnes Agent-Plan note [C3]), sunset warning (Cline 2027-01-15 [141]), and a
  "C1 pending: OpenCode tier unverified" line while `c1Pending` is set.
- `/live off` — write overlay `enabled:false`, then `pi.unregisterProvider(name)` for
  every registered `free-*` provider (immediate, no `/reload` needed). If the active
  model's provider is one of ours: first line of the notify = warning "active model
  belongs to a disabled provider — switch via /model" (D12 edge case).
- `/live on` — overlay `enabled:true`, re-register + sync, notify with counts.

Global `enabled` lives in the D10 overlay file; `/live off` therefore persists across
sessions (D10), not just in memory.

## 6. D7 — quota display (`/live status` line formats)

Provider-side counters are authoritative: display, never guess (D7). Lines (units +
source, per project discipline):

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

Unverified third-party figures (Kilo "200 req/hour/IP") are excluded from display
[142]. `showQuotas: false` in the overlay hides all class lines but preconditions (D3).

## 7. Fixture test plan (zero-dep: `node --test` + `node:assert`)

1. `static-table` — fixtures: `agnes-wiki-table.md`, `agnes-wiki-table.html`,
   `groq-docs-table.md`.
2. `cline-sections` — fixture `cline-recommended.json` (4 sections).
3. `429-observer` — fixture `kilo-429.json`.
4. `openai-list` (standard) — fixtures: `kilo-models.json`, `openrouter-models.json`,
   `groq-models.json`, `pollinations-models.json`, `nim-models.json`.
5. `modelsdev-v2` (standard) — fixture `opencode-models.json`.
6. Engine tests: mapping, snapshot round-trip, overlay merge, hygiene matrix, D2 contract.

Run: `node --test pi-free-catalog/test/` (Node built-in test runner; D11: no npm deps).

## 8. Open item carried into v0

C1 (OpenCode no-key POST) — DONE 2026-12-26 (user-approved). Single no-key POST to
https://opencode.ai/inference/openai/v1/chat/completions with model `big-pickle`
(cost.text.input.price == 0, models.dev free list [143]) returned HTTP 429
`FreeUsageLimitError` — free models not callable key-free today. Tier flipped G0 → G1
in profiles/opencode.json (`c1Pending: false`, `tiers: ["G1"]`), no code change [143].
`/live status` no longer shows the unverified-tier line for OpenCode.
