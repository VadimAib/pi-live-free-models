# Changelog

All notable changes to `pi-live-free-models` are documented in this file.

## [1.11.0] — unreleased

### Added
- `lib/engine.ts`: `isNonChatOnly()` replaces `isImageVideoOnly()` — models with output modality `image`/`video`/`audio`/`embedding`/`moderation`/`rerank` and no `text` are hidden from `/model` by default (D15/D17). `isImageVideoOnly()` remains as a backward-compatible alias.
- `lib/types.ts`: Overlay gains `minContextWindow?: number` (D17) — hides models whose reported `contextWindow` is below the threshold; unknown-context models are not hidden. Per-provider override via `overlay.providers[].minContextWindow`.
- `lib/engine.ts`: `modelsFor()` applies `minContextWindow` filter; bearer-auth provider without a configured API key shows `[no API key: set <ENV>]` in `/live status`; `unmappedBChannelModels` counter surfaces dropped B-channel vendors in `/live status`.
- `index.ts`: `/live context-window on|off|status` subcommand (default OFF; `on` sets 32768 tokens); B-channel unmapped model count passed to engine; all user-facing strings translated to English.

### Changed
- `lib/engine.ts`: `resolveMaxTokens()` conservative fallback raised from `8192` to `32768` to avoid immediate truncation of reasoning-model responses.
- `lib/engine.ts`: `modelsFor()` no longer hides models with an **unknown** reasoning level when `reasoningMinLevel` is active — only confirmed levels below the threshold are hidden.
- `lib/types.ts`: `reasoningMinLevel` doc updated — unknown level is served as-is, not hidden.
- `lib/reasoning-overrides.ts`: comments translated to English.
- `package.json`: version bump 1.10.4 → 1.11.0.

## [1.10.4] — unreleased

### Fixed
- `index.ts`: startup cleanup of `catalog-snapshot.json` — removes `providers` and `channels` entries for providers no longer present in the active profiles (e.g. `nararouter`, `teamorouter`, `freerouter` after their profiles were deleted). Prevents "zombie" models from old versions appearing in `/model` after an extension update.

## [1.10.3] — unreleased

### Changed
- `profiles/orcarouter.json`: removed `optIn: true` — OrcaRouter ships enabled by default (was opt-in, off by default). Catalog sync works without key; inference still requires `ORCAROUTER_API_KEY`.
- `profiles/agnes.json`: `catalog.auth` changed from `"none"` to `"bearer"` — Agnes catalog sync now sends `AGNES_API_KEY` when configured; without a key it returns an empty catalog instead of HTTP 401.
- `index.ts`: `/live refresh` now calls `reRegister()` after sync so the updated snapshot (incl. B-channel merges) is served immediately in `/model` without requiring `/reload`.
- `index.ts`: startup overlay cleanup — `overlay.providers` entries for profiles no longer present in the code (e.g. `freerouter`, `nararouter`, `teamorouter`) are automatically removed on load, preventing legacy user settings from conflicting with the current provider set.

### Fixed
- `lib/types.ts`: `showImageVideoModels` stays `false` by default — image/video-generation-only models hidden from `/model` unless explicitly revealed with `/live images on`.

## [1.10.2] — unreleased

### Removed
- `/live provider <id> on|off` command — PI reliably carries only two words, so the 3–4 word form was mangled by the host. Kept PI-safe two-word forms `/provider-on <id>` and `/provider-off <id>` (both share `setProviderState()`).

### Fixed
- `lib/engine.ts`: `modelsFor()` now returns `[]` for providers disabled in the overlay, so a disabled provider never serves models even if Pi holds a stale registration or snapshot. Engine stores profiles (`profilesForLookup`) for enabled-state lookup.

## [1.10.1] — unreleased

### Added
- `lib/engine.ts`: `B_CHANNEL_VENDOR_MAP` gains `deepseek` and `deepseek-ai` → `free-deepseek`, so modelgrep B-channel entries from DeepSeek vendor are merged into `free-deepseek` instead of landing under `"unknown"`.
- `lib/max-tokens-overrides.ts`: `free-deepseek/deepseek-chat` (8192) and `free-deepseek/deepseek-reasoner` (8192) — DeepSeek `/v1/models` omits `max_completion_tokens`, values from DeepSeek API docs [44].
- `lib/reasoning-overrides.ts`: `free-deepseek/deepseek-reasoner` → level `"high"`, source `reasoning-overrides (manual; DeepSeek-R1 confirmed reasoning)` — DeepSeek API does not report reasoning level in catalog.

### Changed
- `profiles/deepseek.json`: added `optIn: true` — free grant is one-time 5M tokens, not renewable, so provider ships disabled by default (like Cline/Gemini/NIM).
- `lib/bchannel.test.ts`: removed test for deleted `teamorouter.json` profile.
- `lib/live-command.test.ts`: updated expectations — opt-in providers (orcarouter, infron, deepseek, cline, gemini, nim, opencode) are OFF by default and not registered at factory load.
- `README.md`: added `free-deepseek` to API keys table; updated B_CHANNEL_VENDOR_MAP docs to include `deepseek* -> free-deepseek`.
- `AGENTS.md`: moved `deepseek` from default to opt-in profile list.

## [1.10.0] — unreleased

### Added
- `profiles/deepseek.json` — DeepSeek API (`api.deepseek.com/v1`), OpenAI-compatible `chat/completions`; free tier 5M tokens for new users, no card required until grant is used [44]; `DEEPSEEK_API_KEY` required; **opt-in** (`optIn: true`) — free grant is one-time, not renewable, so provider ships disabled by default.
- `profiles/cline.json`: added `optIn: true` — Cline free models return HTTP 403 "only available via Cline product surfaces" on API calls, IDE/CLI-only [138][141]; kept in catalog for discovery only.
- `profiles/gemini.json`: added `optIn: true` — Google Gemini AI Studio requires `GOOGLE_API_KEY`; free tier 10 RPM / 20 RPD / 250K TPM (Gemini Flash) [44][45].
- `profiles/nvidia-nim.json`: added `optIn: true` — NVIDIA NIM requires NVIDIA Developer Program registration (free, no card) [86]; free set comes via B-channel (modelgrep/freellm).

### Changed
- `package.json`: version bump 1.9.0 → 1.10.0.

## [1.9.0] — unreleased

### Fixed
- `lib/engine.ts`: `toProviderModel()` now treats `maxTokens === 0` as missing (was silently passed through as zero, causing Pi to truncate responses immediately). Added `resolveMaxTokens()` with priority: provider value > manual override (`lib/max-tokens-overrides.ts`) > 8192 fallback. Models with an estimated (non-provider) limit carry the flag `maxTokensEstimated: true` so they can be identified in `/live status` and added to overrides with verified data.
- `adapters/openai-list.ts`: added fallback to `top_provider.max_completion_tokens` when the top-level `max_completion_tokens` field is absent (OpenRouter `/v1/models` reports the limit only under `top_provider`). All OpenRouter `:free` models previously fell through to the 8192 fallback; now they carry the real provider value.

### Added
- `lib/max-tokens-overrides.ts`: new manual override file (`providerId/modelId` → `maxTokens`) for models whose provider API omits the max output token limit (JS-rendered docs, missing field in `/v1/models`, …). Pre-filled with verified values from modelgrep API max_output [158]: Cline nemotron-3.5-super-vl (4096 estimate), Kilo nemotron-3.5-super-vl:free (131072), NIM nemotron-3.5-super-vl:free (131072), NIM nemotron-3.5-lightning:free (65536), NIM nemotron-3-ultra-550b-a55b:free (65536), NIM nemotron-3-nano-omni-30b-a3b-reasoning:free (65536), Pollinations liquid/lfm-3-1.7b:free (8192), Pollinations recursive/flint-v1.1:free (235929), Pollinations scaledown/toolcall:free (900000), Pollinations z-ai/glm-5.3:free (943718), OpenRouter prime-intellect/intellect-4:free (131072). Pollinations openai/gpt-* entries remain unverified estimates (8192) since Pollinations API returns null.
- `lib/reasoning.test.ts`: 7 new tests covering `maxTokens` fallback, `maxTokens=0` handling, manual override priority, and provider-value-over-override.


## [1.8.7] — unreleased

### Fixed
- `adapters/openai-list.ts`: `isZero` now handles zero price strings like `"0.000000"` (previously only `"0"` and `"0.0"` were recognised). OrcaRouter models with `pricing.request === "0.000000"` (deepseek-v4.1-flash-1214-free, glm-5.3-flash-free) now pass the `request-zero` free filter and appear in `/model`.

### Added
- `index.ts`: PI reliably carries only the first two words of a command, so `/live provider <id> on|off` (3–4 words) is mangled by the host on submit (the second word is replaced by a completion candidate, e.g. `/live on` / `/live off` / `/live <id>`). Added PI-safe two-word top-level commands `/provider-on <id>` and `/provider-off <id>` (command + provider id = exactly two words) that enable/disable a single `free-*` provider. State is persisted in the overlay, the provider is re-registered immediately, and `/provider-on <id>` primes the catalog via a stale sync. Both share `setProviderState()` with the existing `/live provider <id> on|off` branch (which still works for RPC/full-line clients). Autocompletion offers provider ids.

## [1.8.6] — unreleased

### Fixed
- `profiles/orcarouter.json`: corrected `baseUrl` and `catalog.endpoint` from `https://orcarouter.ai` to `https://api.orcarouter.ai` — OrcaRouter API lives at `api.orcarouter.ai` (web site at `orcarouter.ai` returns HTML 404 for API paths). This was the cause of 404 errors on chat/completions calls.

## [1.8.5] — unreleased

### Fixed
- `adapters/openai-list.ts`: removed `no-pricing` signal (too broad — caught `oc-glm-5-4-economy`/`oc-minimax-m4-economy` without `router.builtin`). Restored `router-builtin` requiring `router.builtin === true`. Added `request-zero` signal for `pricing.request === "0"` models (deepseek-v4.1-flash-1214-free, glm-5.3-flash-free). `free-orcarouter` profile now detects exactly 7 free models instead of 220.

## [1.8.4] — unreleased

### Fixed
- `profiles/orcarouter.json`: added `credential.env: ORCAROUTER_API_KEY` — live test confirmed inference requires valid API key (`/v1/chat/completions` returns `Invalid API key` without key, even with dummy key). Catalog still works without key. Updated notes to reflect that inference requires key from orcarouter.ai dashboard.

## [1.8.3] — unreleased

### Removed
- `profiles/teamorouter.json` — profile deleted. Live price check on teamorouter.com shows non-zero prices for all `-free` models (e.g. DeepSeek Flash 1214 Free: Input $0.15, Output $0.6; Gemini 4 Hydrogen Free: Input $1.5, Output $7.5). Suffix `-free` is marketing, not actual free access. Provider requires payment (`insufficient_balance` error on API calls). Not a free provider — removed from catalog [150][165].

## [1.8.2] — unreleased

### Fixed
- `adapters/openai-list.ts`: `router-builtin` signal now matches router models without any `pricing` field even when the `router` object is absent (OrcaRouter models carry no `router.builtin` flag). Added generic `no-pricing` signal — model with no `pricing` field at all is treated as free. OrcaRouter profile gained `no-pricing` signal so its 5 built-in models (`orcarouter/pod`, `orcarouter/free`, `orcarouter/fusion`, `orcarouter/fusion-flash`, `orcarouter/fusion-mini`) pass the free filter.

## [1.8.1] — unreleased

### Fixed
- `profiles/teamorouter.json`: catalog endpoint was `https://teamorouter.com/v1/models` (web frontend, returns HTML 404) — corrected to `https://api.teamorouter.com/v1/models` (API, returns JSON). Without this fix `/v1/models` hit the website instead of the API and models were unreachable.

## [1.8.0] — unreleased

### Fixed
- `engine.atomicWriteJson`: on Windows `rename(tmp, path)` can fail with `EPERM` when the target file is open or an antivirus holds a handle — `catalog-snapshot.json`, `overlay.json` and `quota-state.json` were silently lost after sync. Now falls back to a direct `writeFile(path, payload)` when `EPERM` occurs, so the snapshot is never silently dropped [D10].
- `loadOverlay`: missing fields in an existing `overlay.json` are now filled in from `DEFAULT_OVERLAY` on load (e.g. `showImageVideoModels` after an update). Previously an existing overlay was returned as-is, so new defaults never reached existing users.

### Changed
- Opt-in providers (`free-infron`, `free-teamorouter`, `free-orcarouter`) are now **enabled by default** after installation. An explicit `/live provider <id> off` still wins and survives a global `/live on`.
- `showImageVideoModels` remains `false` by default — image/video-generation-only models hidden from `/model` unless explicitly revealed with `/live images on`.

## [1.7.0] — unreleased

### Changed
- Startup catalog warm-up reworked to **stale-while-revalidate**: `registerAll()` runs before any network sync, so `/model` serves `catalog-snapshot.json` immediately (offline-safe, no network wait at boot). Stale channels sync **concurrently** (`Promise.allSettled`) under a hard **8 s** deadline — a dead/slow endpoint no longer serial-blocks the rest and never wipes good snapshot data.
- B-channel (modelgrep → NIM/Gemini) now **primed at startup** via `syncBChannel` with ETag/304 handling; previously only refreshed on explicit `/live refresh`.
- `session_start` joins the coalesced `startupRefresh` promise instead of launching a duplicate `syncStale()` — no competing network hits right after boot.
- Version pinned as 1.7.0 across `package.json`, `README.md`, `AGENTS.md`, `CHANGELOG.md`; no tags, no GitHub releases — commits to `main` only per project policy.

## [1.6.0] — 2026-12-27

### Removed
- `nararouter` profile — pay-as-you-go pricing confirmed (`input_idr_per_1k`, `output_idr_per_1k`, `payg_enabled: true`), not free
- `freerouter` profile — endpoint returns HTTP 530, unreachable even with VPN from RF

### Changed
- `teamorouter` free detection switched from `pricing.request` to `suffix:-free` — 5 models confirmed (`deepseek-flash-1214-free`, `deepseek-flash-free`, `deepseek-v4-flash-free`, `gemini-4-hydrogen-free`, `glm-5.3-flash-free`); key-gated via `TEAMO_API_KEY` remains
- `orcarouter` free detection switched from `pricing.request` to `router-builtin` — 5 built-in models confirmed (`orcarouter/pod`, `orcarouter/free`, `orcarouter/fusion`, `orcarouter/fusion-flash`, `orcarouter/fusion-mini`); free status inferred from missing `pricing` field
- `adapters/openai-list.ts`: added `router-builtin` signal handling in `isFreeNative()`
- Version pinned as 1.6.0 across `package.json`, `README.md`, `AGENTS.md`, `CHANGELOG.md`; no tags, no GitHub releases — commits to `main` only per project policy

## [1.5.0] — 2026-12-27

### Changed
- Release line finalized for npm publish: version pinned as 1.5.0 across `package.json`, `README.md`, `AGENTS.md`; no tags, no GitHub releases — commits to `main` only per project policy
- Full docs consistency refresh: structure tree includes `lib/live-command.test.ts`; D16 reasoning source table completes the D16 spec row-by-row; OpenCode C1 marked done (G1 tier flip); `/live` command matrix covers all six subcommands
- Closed-world B-channel vendor mapping documented (AGENTS.md / README): `B_CHANNEL_VENDOR_MAP` maps only vendors with a registered free-* provider; unmapped vendors are intentionally dropped

### Fixed
- `/live` subcommand dispatch matched the full argument string, so `/live provider <id> <action>` and `/live images <sub>` fell through to "unknown subcommand"; now dispatches on the first token (caught by `lib/live-command.test.ts`)
- Shipped-file doc comments in `lib/types.ts` and `adapters/openai-list.ts` translated to English to match the shipped docs

## [1.4.3] — 2026-12-27

### Fixed
- `/live` dispatch: the subcommand was matched against the **full** argument string, so `/live provider <id> <action>` and `/live images <sub>` fell through to "unknown subcommand" (only the bare forms worked). Now dispatches on the first token
- shipped-file doc comments in `lib/types.ts` and `adapters/openai-list.ts` translated to English to match the shipped docs

### Added
- `lib/live-command.test.ts` — 11 end-to-end tests for the `/live` handler (factory + mock Pi API, network blocked, isolated `PI_CODING_AGENT_DIR`); caught the dispatch bug above
- `.dev/adr/` — ADR 0001–0003 (no bundled snapshot; D16 unknown-reasoning hiding; B-channel chain + closed-world vendor dropping)

### Changed
- B-channel vendor mapping closed as a documented design decision (closed-world `B_CHANNEL_VENDOR_MAP`): AGENTS.md / README open items retired

## [1.4.2] — 2026-12-27

### Fixed
- `profiles/gemini.json`: added missing `catalog.auth` field so the profile passes `validateProfile()` instead of being silently dropped at load time
- `isImageVideoOnly()`: a reported `flags.output` modality is now the deciding signal — image/video-only output is hidden even with the default `input: ["text"]` (D15 hiding was inert for B-channel/modelgrep entries), and id-based hints no longer override reported text output
- `/live provider <id> on`: triggers `syncStale()` so a freshly enabled opt-in provider gets a primed catalog instead of registering with 0 models; warns when the global free-* toggle is off. Also: case-insensitive args, `provider status` lists all, `provider` added to top-level autocomplete, explicit per-provider off survives a global `/live on`
- `syncBChannel` 304: primary source not modified => fallback mirrors are no longer pulled (D4); previously known model count reported via `prevChannels` instead of a misleading 0
- relative imports in `index.ts` and adapters now use explicit `.ts` extensions (resolves under native Node type stripping, not only jiti)
- `profiles/teamorouter.json`: key-gated — `credential.env: TEAMO_API_KEY` + catalog `auth: "bearer"` (was `auth: "none"` with a key note but no key path, so a user with a key could not use the provider); catalog stays empty until the key is set
- `/live status` now surfaces B-source mirror channels (`freellm`, `freellms`) that had no profile and were previously invisible

### Changed
- `profiles/cline.json`: removed stray `c1Pending: false` (C1 was the OpenCode check; never applied to Cline)
- `profiles/nvidia-nim.json`: catalog note clarifies the endpoint is reference-only — discovery is B-channel, sync never calls it
- docs: CHANGELOG dead GitHub release links removed; `AGENTS.md` / README stale version and source pointers cleaned; `sources/` + `00-overview.md` documented as git-only research (not in the npm `files` whitelist); glossary drift entries rewritten

### Added
- `lib/adapters.test.ts` — import smoke tests for all 8 adapter modules and `safeReasoningLevel` (guards against type-only import regressions)

## [1.4.1] — 2026-12-27

### Fixed
- `modelsdev-v2` / `static-table` adapters: import `safeReasoningLevel` as a value (was type-only in part), fixing a runtime `ReferenceError` when D16 reasoning parsing ran

## [1.4.0] — 2026-12-27

### Added
- `/live provider <id> on|off|status` — per-provider enable/disable for free-* providers; state persisted in overlay.json, survives restarts; independent of `/live off|on` and G2 opt-in logic; autocompletion for provider ids
- `modelgrep` discovery profile (catalog-only, no-key) + two RU/CIS opt-in router profiles (`teamorouter`, `orcarouter`), live-checked without VPN; `nararouter` (pay-as-you-go, not free) and `freerouter` (HTTP 530, unreachable) removed

### Changed
- D15 B-channel: `syncBChannel` passes `m.modality.output` into `toProviderModel` so `flags.output` is set and image/video-only models are hidden by default
- `syncBChannel`: ETag/Last-Modified caching (`bChannelEtagCache`, 304 handling) to respect the modelgrep 60 RPM/IP limit
- `loadProfiles` runs `validateProfile()` (required fields: id, providerId, catalog.adapter, …) with clear error messages
- RU router profiles updated after live check (nara/free endpoints down, teamo key-gated, orca 2 free models confirmed)

### Added
- `lib/bchannel.test.ts` — 12 unit tests for the new profiles and `syncBChannel` vendor mapping

## [1.3.0] — 2026-12-27

### Added
- D16: model reasoning levels defined only from direct provider signals — never guessed from model id/name
- `ReasoningLevel`: `"none" | "low" | "medium" | "high" | "max"` in `lib/types.ts`
- `ReasoningInfo`: `{ level?, maxTokens?, source }` with `source` naming the provider field (`reasoning_effort`, `supports_thinking`, `agnes-docs`, `gemini-docs`, `gemini-api`, `groq-docs-table`, `static-table`, `models-dev`)
- `safeReasoningLevel()` validator — rejects unknown strings from HTML/API (e.g. `"ultra"`)
- `openai-list` adapter: reads `reasoning_effort` / `supports_thinking` / `reasoning` from provider JSON
- `modelsdev-v2` adapter: reads `reasoning_effort` / `reasoning` / `thinking` from catalog records
- `agnes-model-docs` adapter: extracts reasoning level from Agnes wiki HTML (`source: "agnes-docs"`)
- `gemini-model-docs` adapter: extracts reasoning level from Gemini docs HTML (`source: "gemini-docs"`); reads `thinking: true` from Gemini Models API body (`source: "gemini-api"`)
- `groq-docs-table` adapter: extracts reasoning level from Groq docs table cells (`source: "groq-docs-table"`)
- `static-table` adapter: reads `reasoningColumn` from profile `freeFilter`, extracts level from table column (`source: "static-table"`)
- `lib/reasoning.test.ts` — 23 unit tests (node --test) covering all reasoning sources and filters
- Overlay `reasoningMinLevel` (`"low" | "medium" | "high" | "max"`) hides models below that level from `/model`; per-provider override via `overlay.providers[].reasoningMinLevel`
- `/live status` shows `[reasoning: N (high: 1, medium: 2, …)]` per provider

### Changed
- `ProviderModelEntry.reasoning` and `FreeModelHit.reasoning` changed from `boolean` to `ReasoningInfo | undefined`; removed `?? false` default — absence means "provider did not report", not "confirmed no reasoning"
- `package.json` version bumped to `1.3.0` (spec-v0 now covers D1-D16)

### Fixed
- `stripTags` in `agnes-model-docs`, `gemini-model-docs`, `groq-docs-table` replaces tags with spaces so adjacent words (e.g. `effort high`) don't merge

### Removed
- None

## [1.1.1] — 2026-12-25

### Fixed
- `isImageVideoOnly()`: id-based fallback now catches standalone `video` / `image` segments in model ids (e.g. `agnes-video-2.5-flash`, `agnes-image-…`) so generation-only models from vendors like Agnes are hidden from `/model` by default and don't cause HTTP 400 on chat endpoints

## [1.1.0] — 2026-12-25

### Added
- `/live images on|off|status` command (D15): image/video-generation-only models hidden from `/model` by default via `overlay.showImageVideoModels`, persisted in `overlay.json`; detection trusts adapter-reported `output` modality, falls back to model-id hints (dall-e, midjourney, stable-diffusion, flux, sora, veo, kling, …)
- `FreeModelHit.output` field and `ProviderModelEntry.flags.output` to carry output modality from adapters
- `isImageVideoOnly()` helper in `lib/engine.ts` for generation-only model detection
- `/live status` shows `[N image/video hidden]` per provider when models are hidden

## [1.0.1] — 2026-12-26

### Released
- Package renamed from `pi-free-catalog` to `pi-live-free-models` (name `pi-free-catalog` already occupied on npm by another owner).
- Version aligned to `1.0.1` across `package.json`, `CHANGELOG.md` and GitHub.
- Cline: model visible in `/model` (`cline-free/nemotron-3.5-super-vl`) but API calls return HTTP 403 ("only available via Cline product surfaces") — kept visible for discovery, precondition documented in profile.

## [1.0.0] — 2026-12-26

### Released
- First public npm publication.
- `opencode`: tier flipped G0 → G1 after C1 OpenCode no-key POST test (data-only change, `profiles/opencode.json`, no code) [143].
- Verified on a real Pi session: `/live refresh` returns 9/9 channels ok; `opencode ok 10 free`; `/model` surfaces `free-opencode` models; `/live status` shows tier + quota lines. Publish blocker cleared.
- **No GitHub tag or release:** per project policy `v1.0.0` is not tagged and no GitHub release is created. Push is commits to `main` only; the npm package version is the release identity.

## [0.0.2] — 2026-12-26

### Fixed
- `engine.atomicWriteJson`: unique tmp filename (`pid + timestamp + counter`) so parallel `saveSnapshot` calls from `syncAll` no longer collide on the same `catalog-snapshot.json.tmp-<PID>` and fail with `ENOENT` on `rename` (pollinations / cline FAIL in `/live refresh`)
- `Engine.sync`: dedupe `ProviderModelEntry` by `id` within one provider so duplicated vendor entries never inflate the served catalog

### Changed
- Default branch is **`main`**; remote `master` branch deleted and must never be recreated (project policy: commits to `main` only, no tags, no GitHub releases)

## [0.0.1] — 2026-12-26

### Removed
- Bundled offline snapshot `snapshot-2026-12-25.json` (D1 simplified — no startup seed; catalog loads from network on first sync)
- `.dev/decisions.md`, `.dev/STATE.md`, `.dev/adr/`, `.dev/scratch/` (migration rudiments, not user-facing)

### Changed
- `cline`: promoted from `catalog-only` to `register` — syncs via `/live refresh` (cline-free/* section) [141]
- `opencode`: tier flipped G0 → G1 after C1 OpenCode no-key POST test (2026-12-26)
- `groq`: auth changed from `"none"` to `"bearer"`; engine skips catalog sync when no bearer key is configured
- `pollinations`: dropped broken `?free=true&agent=true` query; free models detected via `paid_only: false` with zero pricing
- Commit history re-authored as `pi-free-catalog <pi-free-catalog@localhost>`; personal email removed

### Fixed
- `engine.sync`: guarded against missing `catalog` / `freeFilter`; no `TypeError` on missing profile fields

### Verified
- E2E on real Pi session: `/live refresh` returns 9/9 channels ok; `opencode ok 10 free`; `/model` shows `free-opencode` models; `/live status` displays tier + quota lines. Publish blocker cleared.

## [0.0.0] — 2026-12-26

### Added
- Initial release: 10 D2 provider profiles (openrouter, kilo, opencode, agnes, groq, cline, infron, pollinations, nvidia-nim, gemini)
- 4 adapters: `openai-list`, `modelsdev-v2`, `static-table`, `cline-sections`, `429-observer`
- `/live refresh | status | off | on` command namespace (D12)
- In-memory registration via `pi.registerProvider()` + `refreshModels()`; never writes `models.json` (D1)

### Changed
- `cline`: promoted from `catalog-only` to `register` — syncs via `/live refresh` (cline-free/* section) [141]
- `opencode`: tier flipped G0 → G1 after C1 OpenCode no-key POST test (2026-12-26)
- `groq`: auth changed from `"none"` to `"bearer"`; engine skips catalog sync when no bearer key is configured
- `pollinations`: dropped broken `?free=true&agent=true` query; free models detected via `paid_only: false` with zero pricing

### Fixed
- `engine.sync`: guarded against missing `catalog` / `freeFilter`; no `TypeError` on missing profile fields

### Verified
- E2E on real Pi session: `/live refresh` returns 9/9 channels ok; `opencode ok 10 free`; `/model` shows `free-opencode` models; `/live status` displays tier + quota lines. Publish blocker cleared.
