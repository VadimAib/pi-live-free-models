# Changelog

All notable changes to `pi-free-catalog` are documented in this file.

## [0.0.0] — 2026-12-26

### Added
- Initial release: 10 D2 provider profiles (openrouter, kilo, opencode, agnes, groq, cline, infron, pollinations, nvidia-nim, gemini)
- 4 adapters: `openai-list`, `modelsdev-v2`, `static-table`, `cline-sections`, `429-observer`
- Bundled snapshot `snapshot-2026-12-25.json` for offline startup (D1)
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

[0.0.0]: https://github.com/VadimAib/pi-free-catalog/releases/tag/v0.0.0
