# Changelog

All notable changes to `pi-live-free-models` are documented in this file.

## [1.3.0] — Unreleased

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

## [1.1.1] — Unreleased

### Fixed
- `isImageVideoOnly()`: id-based fallback now catches standalone `video` / `image` segments in model ids (e.g. `agnes-video-2.5-flash`, `agnes-image-…`) so generation-only models from vendors like Agnes are hidden from `/model` by default and don't cause HTTP 400 on chat endpoints

## [1.1.0] — Unreleased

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
- **No GitHub tag or release:** per project policy (see `AGENTS.md` Git workflow) `v1.0.0` is not tagged and no GitHub release is created. Push is commits to `main` only; the npm package version is the release identity.

## [0.0.2] — 2026-12-26

### Fixed
- `engine.atomicWriteJson`: unique tmp filename (`pid + timestamp + counter`) so parallel `saveSnapshot` calls from `syncAll` no longer collide on the same `catalog-snapshot.json.tmp-<PID>` and fail with `ENOENT` on `rename` (pollinations / cline FAIL in `/live refresh`)
- `Engine.sync`: dedupe `ProviderModelEntry` by `id` within one provider so duplicated vendor entries never inflate the served catalog

### Changed
- Default branch is **`main`**; remote `master` branch deleted and must never be recreated (see `AGENTS.md` Git workflow)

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

[0.0.1]: https://github.com/VadimAib/pi-live-free-models/releases/tag/v0.0.1
[0.0.0]: https://github.com/VadimAib/pi-live-free-models/releases/tag/v0.0.0
