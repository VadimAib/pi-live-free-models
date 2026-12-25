# pi-free-catalog

Domain terms for the Pi coding-agent extension that registers free LLM model providers in-memory and exposes the `/live` command namespace.

## Language

**Provider**:
A free-model source bundled with the extension, described by one JSON profile and at most one adapter. A provider is either **registered** or **catalog-only**.
_Avoid_: model source, endpoint, API

**Provider role**:
Whether a provider is `register` (passed to `pi.registerProvider()`) or `catalog-only` (listed in `/live status` but never registered). Cline is the only `catalog-only` provider.
_Avoid_: registration mode, role type

**Tier**:
The free-ness classification of a provider: G0 (no key, anonymous), G1 (key required), G2 (opt-in with a balance precondition), G3 (excluded). Ships G0+G1 by default; G2 is opt-in.
_Avoid_: tier level, pricing tier, grade

**Channel**:
A data source for catalog discovery: B channel (third-party sources such as modelgrep/freellm/freellms), A lane (vendor catalogs), C (dated snapshot for offline startup).
_Avoid_: source, feed, upstream

**Free-filter mode**:
How "free" is computed for a provider's models: `native` (pricing/suffix fields), `static-table` (vendor docs table), `b-channel` (third-party flag), `section` (a named section of a catalog response).
_Avoid_: free mode, free rule

**Free signal**:
A declarative class marking a model as free: `price-zero`, `suffix: free`, `isFree`, `catalog-section`, `external-static-table`, `third-party-flag`.
_Avoid_: free flag, free indicator

**Quota class**:
The type of quota shown in `/live status`: `none`, `precondition`, `reset-daily`, `reset-rolling-24h`, `trial-drift`, `live-counter`, `empirical-429`, `response-headers` (shipped); `reset-hourly`, `reset-monthly` (schema-only, no value line).
_Avoid_: quota type, rate limit class

**Overlay**:
The user-writable runtime config controlling `enabled`, `credentialSource`, `showQuotas`, `pollOverrideHours`, `hideUnverified` per provider. Persisted under the agent dir; `/live off`/`/live on` write to it.
_Avoid_: user config, settings, preferences

**Catalog snapshot**:
A persisted copy of fetched catalog data used for offline startup before any network call. Bundled at release (`snapshot-YYYY-MM-DD.json`) and refreshed into the agent-dir copy after every sync.
_Avoid_: snapshot file, cache, backup

**Quota state**:
Persisted runtime state tracking live counters, empirical-429 observations, trial-drift results, and response headers per provider. Written under the agent dir after syncs.
_Avoid_: state file, quota cache

**Precondition**:
A gate surfaced before a provider's first use: `g2-balance` (e.g. Infron $5 minimum), `privacy-note`, or `note`. A provider with an unmet precondition does not register.
_Avoid_: gate, requirement, guard

**/live command**:
The notify-only command namespace `refresh` / `status` / `off` / `on` for forced sync, per-provider status, disabling all `free-*` providers, and re-enabling them.
_Avoid_: live command, live subcommand

**c1Pending**:
A profile flag marking that the OpenCode tier decision awaits an empirical no-key POST check. When set, `/live status` shows an unverified-tier line.
_Avoid_: pending flag, tier pending
