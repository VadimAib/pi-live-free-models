# pi-free-catalog

Auto-updating catalog of **free LLM models** for the Pi coding agent.

**Decisions:** D1–D14 (see `.dev/spec-v0.md` and `F:\researches\Free AI Models\arch-decisions.md`).
**Name:** `pi-free-catalog` (D14; supersedes D12 candidate `pi-models-live`). Command namespace `/live` is unchanged.

## What it does

Registers free-model providers in-memory via `pi.registerProvider()` + `refreshModels()` (never writes `models.json` — D1), refreshes catalogs event-driven (no timers — D8), and exposes `/live refresh|status|off|on` (D12). Ships G0+G1 providers by default; G2 (Infron) is opt-in with a `$5` balance precondition surfaced before first use (D5). Local/self-hosted endpoints are out of scope (D6) — see `pi-openai-api-models-sync` [90] / `pi-custom-model-provider` [148].

## Structure

```
pi-free-catalog/
├── index.ts              extension factory: D1/D8 triggers, D12 /live commands
├── package.json          pi manifest, zero runtime dependencies (D11)
├── .dev/spec-v0.md        full implementation spec (D2 profiles, D7/D8/D10/D12 details, test plan)
├── snapshot-2026-12-25.json   bundled dated snapshot (D1 offline startup seed)
├── lib/
│   ├── types.ts          Profile, Quota, Overlay, CatalogSnapshot, ProviderModelEntry schemas
│   └── engine.ts         sync engine: HTTP hygiene, snapshot/state I/O, mapping, B-channel
├── adapters/             D2 parsers (pure data in/out, no side effects)
│   ├── openai-list.ts    standard parser 1 (OpenRouter/Kilo/Agnes/Groq/Pollinations/NIM)
│   ├── modelsdev-v2.ts   standard parser 2 (OpenCode models.dev v2)
│   ├── static-table.ts   adapter A (Agnes wiki pricing table, Groq docs table)
│   ├── cline-sections.ts adapter B (Cline recommended-models free section, catalog-only)
│   └── 429-observer.ts   adapter C (empirical-429 observer for Kilo)
├── profiles/*.json       10 D2 profiles: openrouter, kilo, opencode, agnes, groq,
│                         cline (catalog-only), infron, pollinations, nvidia-nim, gemini
├── .dev/fixtures/        10 test fixtures (kilo/openrouter/groq/pollinations/nim models,
│                         agnes wiki table Markdown + HTML, groq docs table, cline
│                         recommended-models, kilo 429 anonymous/keyed)
└── .dev/test/           5 node --test suites, 18 tests (zero-dep, D11)
```

## How to run

With the Pi harness (1.11.0) whose session dir is `F:\pi-free-catalog\`:

```bash
# quick test (no install)
pi -e F:\pi-free-catalog\index.ts

# or install into the agent extensions directory for auto-discovery / /reload
# copy the whole folder into ~/.pi/agent/extensions/ (or PI_CODING_AGENT_DIR override)
```

## Install as a Pi package

`pi-free-catalog` is a plain directory with a `pi` manifest (`"pi": { "extensions": ["./index.ts"] }`) and **zero runtime dependencies** (D11) — only `node:*` + Pi's host APIs [98]. Install and manage it like any Pi package:

```bash
# one-off try without installing (cached under ~/.pi/agent/tmp/extensions/) [98]
pi -e F:/pi-free-catalog/index.ts

# install from a local path (personal declaration in ~/.pi/agent/settings.json) [98]
pi install ./pi-free-catalog

# from git (pinned ref, reconciled by `pi update --extensions`) [98]
pi install git:github.com/<you>/pi-free-catalog@v0.0.0

# from npm (after publishing to the registry) [98]
pi install npm:pi-free-catalog@0.0.0

pi list               # show configured packages
pi remove <source>    # remove a package
pi update --extensions# reconcile all installations
```

Personal declarations live in `~/.pi/agent/settings.json`; pass `--local`/`-l` to write to `.pi/settings.json` instead. Packages load only after project trust is granted — review third-party sources before trusting [98]. Adding `"keywords": ["pi-package"]` makes the package eligible for the Pi package gallery (pi.dev/packages) [98].

Commands (all `notify`-only, print/json-safe):

| command | meaning |
|---|---|
| `/live refresh` | forced catalog sync of all enabled channels |
| `/live status` | per-provider tier, last sync vs `maxStalenessHours`, D7 quota lines |
| `/live off` | disable all `free-*` providers (persisted in overlay, immediate unregister) |
| `/live on` | re-enable, re-register, sync |

## Vendors (profiles)

OpenRouter [85][134], Kilo AI Gateway `ai-gateway.kilo.ai/api/v1` [140][142] (D13 single host),
OpenCode [143] (tier pending C1), Agnes AI trial prices [133], Groq static table [79][136],
Cline `recommended-models` catalog-only [141], Infron G2 opt-in $5 [137],
Pollinations [135], NVIDIA NIM [86], Gemini AI Studio [89].

## Research background

Project research and architectural decisions live in:
`F:\researches\Free AI Models\` — `arch-decisions.md` (D1–D14), `arch-question-forms.md` (Q1–Q12),
`AGENTS.md` (project rules, append-only), `sources/*.md` (148 source notes).
The extension docs intentionally do **not** copy source links; they point at the research folder above.

## Open item

**C1 (OpenCode no-key POST test):** DONE 2026-12-26 — user-approved test POST to
`https://opencode.ai/inference/openai/v1/chat/completions` (model `big-pickle`, from
models.dev free list [143]) returned HTTP 429 `FreeUsageLimitError`
("Free models work in OpenCode; subscribe to OpenCode Go to keep going"). Free models are
not callable key-free today -> tier flipped G0 -> G1 (data-only change,
`profiles/opencode.json`, no code) [143]. `/live status` no longer shows the
unverified-tier line for OpenCode.

## Tests

```bash
node --test --experimental-strip-types .dev/test/*.test.ts
```
(18 tests, Node built-in runner; zero npm dependencies per D11.)
