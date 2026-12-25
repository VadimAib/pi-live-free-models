# pi-free-catalog — project map

Auto-updating catalog of **free LLM models** for the Pi coding agent.
Extension entry point: `index.ts`. Package name `pi-free-catalog` (D14).

> User-facing documentation: [`README.md`](./README.md) — structure, commands, API keys, research background.

## Purpose

Registers free-model providers in-memory via `pi.registerProvider()` + `refreshModels()` (never writes `models.json` — D1), refreshes catalogs event-driven (no timers — D8), and exposes `/live refresh|status|off|on` (D12). Ships G0+G1 providers by default; G2 (Infron) is opt-in with a `$5` balance precondition surfaced before first use (D5). Local/self-hosted endpoints are out of scope (D6). No bundled offline snapshot — catalog loads from network on first `/live refresh` (D1 simplified, no startup seed shipped).

## Structure

| Path | Role |
|---|---|
| `index.ts` | Extension factory: D1/D8 triggers, D12 `/live` commands |
| `package.json` | Pi manifest, zero runtime dependencies (D11) |
| `lib/types.ts` | Profile, Quota, Overlay, CatalogSnapshot schemas |
| `lib/engine.ts` | Sync engine: HTTP hygiene, snapshot/state I/O, mapping, B channel |
| `adapters/` | D2 parsers (pure data in/out, no side effects) |
| `profiles/*.json` | 10 D2 profiles (data, not code — do not hand-edit) |
| `.dev/fixtures/` | Test fixtures (do not touch) — local only, not shipped |
| `.dev/test/` | `node --test` suites, zero deps — local only, not shipped |
| `.dev/GLOSSARY.md` | Domain glossary (tracked exception to `.dev/` gitignore) |
| `.dev/` | Dev workspace — gitignored, not shipped |

## Architecture decisions applied (pre-publish cleanup)

- **Removed bundled snapshot** (`snapshot-2026-12-25.json` deleted): D1 simplified — no offline startup seed; catalog loads from network on first sync. Runtime `catalog-snapshot.json` is still written under the agent dir after every sync (D10).
- **Removed `.dev/` migration rudiments**: `.dev/decisions.md`, `.dev/STATE.md`, `.dev/adr/`, `.dev/scratch/` deleted. `.dev/` now contains only `GLOSSARY.md` (tracked), `fixtures/`, `test/`.
- **Doc consistency**: Cline role is `register` everywhere (was `catalog-only`); research path is relative (`researches/Free AI Models/`); `AGENTS.md` ↔ `README.md` cross-linked.
- **Commit history cleaned**: all commits re-authored as `pi-free-catalog <pi-free-catalog@localhost>`; personal email removed from history.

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
- Open items after this migration live in the local `.dev/` workspace (not shipped).
- **Publish (push to GitHub):** UNBLOCKED — E2E verified on a real Pi session (user-confirmed, 2026-12-26). `/live refresh` returns 9/9 channels ok; `opencode ok 10 free` among them; `/model` shows `free-opencode` provider models; `/live status` displays quota lines. Ready to push.

## Research background

Project decisions and source notes live outside this package:
`researches/Free AI Models/` — `arch-decisions.md` (D1–D14), `arch-question-forms.md` (Q1–Q12), `AGENTS.md` (project rules), `sources/*.md` (148 source notes).
The extension docs intentionally do **not** copy source links; they point at the research folder above.
