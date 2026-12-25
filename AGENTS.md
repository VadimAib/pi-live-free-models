# pi-free-catalog — project map

Auto-updating catalog of **free LLM models** for the Pi coding agent.
Extension entry point: `index.ts`. Package name `pi-free-catalog` (D14).

## Purpose

Registers free-model providers in-memory via `pi.registerProvider()` + `refreshModels()` (never writes `models.json` — D1), refreshes catalogs event-driven (no timers — D8), and exposes `/live refresh|status|off|on` (D12). Ships G0+G1 providers by default; G2 (Infron) is opt-in with a `$5` balance precondition surfaced before first use (D5). Local/self-hosted endpoints are out of scope (D6).

## Structure

| Path | Role |
|---|---|
| `index.ts` | Extension factory: D1/D8 triggers, D12 `/live` commands |
| `package.json` | Pi manifest, zero runtime dependencies (D11) |
| `lib/types.ts` | Profile, Quota, Overlay, CatalogSnapshot schemas |
| `lib/engine.ts` | Sync engine: HTTP hygiene, snapshot/state I/O, mapping, B channel |
| `adapters/` | D2 parsers (pure data in/out, no side effects) |
| `profiles/*.json` | 10 D2 profiles (data, not code — do not hand-edit) |
| `.dev/fixtures/` | Test fixtures (do not touch) |
| `.dev/test/` | `node --test` suites, 18 tests, zero deps |
| `snapshot-2026-12-25.json` | Bundled dated snapshot (D1 offline startup seed) |
| `.dev/spec-v0.md` | Full implementation spec (D2 profiles, D7/D8/D10/D12 details, test plan) |
| `.dev/decisions.md` | Decisions D1–D14 |
| `.dev/GLOSSARY.md` | Domain glossary (tracked exception to `.dev/` gitignore) |
| `.dev/STATE.md` | Open decisions and analysis gaps |
| `.dev/` | Dev workspace (specs, decisions, state) — gitignored, not shipped |

## Commands (notify-only)

| Command | Meaning |
|---|---|
| `/live refresh` | Forced catalog sync of all enabled channels |
| `/live status` | Per-provider tier, last sync vs `maxStalenessHours`, D7 quota lines |
| `/live off` | Disable all `free-*` providers (persisted in overlay) |
| `/live on` | Re-enable, re-register, sync |

Run tests: `node --test --experimental-strip-types .dev/test/*.test.ts`

## Open items

- **C1 (OpenCode no-key POST)** — DONE 2026-12-26. OpenCode tier flipped G0 → G1 (`profiles/opencode.json`).
- See `.dev/STATE.md` for items still open after this migration.

## Research background

Project decisions and source notes live outside this package:
`F:\researches\Free AI Models\` — `arch-decisions.md` (D1–D14), `arch-question-forms.md` (Q1–Q12), `AGENTS.md` (project rules), `sources/*.md` (148 source notes).
The extension docs intentionally do **not** copy source links; they point at the research folder above.
