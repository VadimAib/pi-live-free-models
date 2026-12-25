# Decisions D1–D14 — pi-free-catalog

Source: `spec-v0.md` section 0 and body (root file left untouched per migration scope).

| ID | Decision | Detail |
|---|---|---|
| D1 | In-memory register + refresh, no `models.json` writes | `registerProvider()` + `refreshModels()` in-memory only; never writes `models.json` [115][116]. |
| D2 | Data profiles + typed adapters; adapters data-only | One JSON profile per provider + at most one optional adapter. Adapters return plain data, never call `registerProvider`, never write state. |
| D3 | Shipped profiles + strict user overlay | Profiles bundle with the package; user overlay `overlay.json` controls enabled/credentialSource/showQuotas/pollOverrideHours/hideUnverified. |
| D4 | Sources B+A+C | modelgrep/freellm/freellms (B channel) + vendor catalogs (A lane) + dated snapshot (D1 offline seed) [80][81][82]. |
| D5 | Tiers G0+G1 default, G2 opt-in with $5 precondition, G3 out | G2 (Infron) opt-in; `$5 balance precondition` surfaced before first use [137]. G3 excluded. |
| D6 | Remote-only; local endpoints out of scope | Local/self-hosted endpoints out of scope; docs point to [90][148]. |
| D7 | Quota classes B: static + dynamic + 2 schema-only | Shipped: `none`, `precondition`, `reset-daily`, `reset-rolling-24h`, `trial-drift`, `live-counter`, `empirical-429`, `response-headers`. Schema-only: `reset-hourly`, `reset-monthly`. |
| D8 | Event-driven, no timers | Triggers: factory, `session_start`, `model_select`, `before_provider_request`, `agent_settled`, `/live refresh`. No timers/watchers. |
| D9 | List-only, no fallback/router in v0 | No auto-fallback, no two-gateway routing [83][84]. |
| D10 | State under agent dir, 3 files + session audit | `overlay.json`, `catalog-snapshot.json`, `quota-state.json` under `<agent-dir>/extensions/pi-free-catalog/`. Session audit via `pi.appendEntry("free-models-sync", ...)`. |
| D11 | Standalone, zero runtime deps, zero code copying | `node:*` + host APIs only; no npm dependencies. |
| D12 | `/live refresh|status|off|on`, notify-only | Notify-only: no `select`/`confirm`/`input`; `ctx.ui.notify` safe in tui/rpc and no-op in print/json [117]. |
| D13 | Kilo: single documented host | `ai-gateway.kilo.ai/api/v1` [140]. |
| D14 | Package name `pi-free-catalog` | Supersedes D12 candidate `pi-models-live`. Command namespace `/live` is unchanged. |
