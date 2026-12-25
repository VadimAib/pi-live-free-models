# pi-free-catalog

Domain terms for the Pi coding-agent extension that registers free LLM model providers in-memory and exposes the `/live` command namespace.

## Language

**Provider**:
A free-model source bundled with the extension, described by one JSON profile and at most one adapter. A provider is either **registered** or **catalog-only**.
_Avoid_: model source, endpoint, API

**Provider role**:
Whether a provider is `register` (passed to `pi.registerProvider()`) or `catalog-only` (listed in `/live status` but never registered). No provider is currently `catalog-only`; Cline was promoted to `register` (see `profiles/cline.json`).
_Avoid_: registration mode, role type

**Tier**:
The free-ness classification of a provider: G0 (no key, anonymous), G1 (key required), G2 (opt-in with a balance precondition). Ships G0+G1 by default; G2 is opt-in. G3 is not a shipped tier.
_Avoid_: tier level, pricing tier, grade

**Channel**:
A B-channel third-party discovery source (modelgrep / freellm / freellms) that feeds free model entries via `syncBChannel`. A per-profile sync record is a **sync slot** (`snapshot.channels[profile.id]`), not a channel.
_Avoid_: source, feed, upstream, slot

**Sync slot**:
A per-provider record in `snapshot.channels[profile.id]` holding `ok`, `models` count, `at` timestamp, and optional `error`. One per enabled provider with a discovery endpoint.
_Avoid_: channel (for per-provider records)

**Free-filter mode**:
How "free" is computed for a provider's models: `native` (pricing/suffix fields), `static-table` (vendor docs table), `b-channel` (third-party flag), `section` (a named section of a catalog response).
_Avoid_: free mode, free rule

**Free signal**:
A declarative class marking a model as free: `price-zero`, `suffix: free`, `isFree`, `catalog-section`, `external-static-table`, `third-party-flag`. OpenRouter/Kilo also use `sentinel-exclude:-1` to exclude dynamic-router models priced at `-1`.
_Avoid_: free flag, free indicator

**Quota class**:
The type of quota shown in `/live status`: `none`, `precondition`, `reset-daily`, `reset-rolling-24h`, `trial-drift`, `live-counter`, `empirical-429`, `response-headers` (shipped); `reset-hourly`, `reset-monthly` (schema-only, no value line).
_Avoid_: quota type, rate limit class

**Overlay**:
The user-writable runtime config controlling `enabled`, `showQuotas`, `pollOverrideHours` per provider. Persisted under the agent dir; `/live off`/`/live on` write to it.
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
A profile flag recording the outcome of check C1 (OpenCode no-key POST). When `true`, `/live status` shows an unverified-tier line. C1 is done (2026-12-26): OpenCode flipped G0 → G1, `c1Pending: false`.
_Avoid_: pending flag, tier pending

**Provider id**:
The `free-` prefixed name passed to `pi.registerProvider()` (profile field `providerId`); distinct from the profile's internal `id`.
_Avoid_: profile id for registration

**refreshModels**:
The Pi hook through which a registered provider serves its model list; returns the in-memory cache, performs no network, and replaces the provider's models (replacement semantics).
_Avoid_: catalog sync, discovery

**maxStalenessHours**:
Per-catalog freshness budget in hours; a channel older than this is stale and is background-synced on the next trigger.
_Avoid_: staleness, TTL, cache age

**Free model count**:
The number of entries in a channel/sync-slot snapshot after the profile's free filter has been applied.
_Avoid_: models, model count

**Session audit**:
Append-only `pi.appendEntry("free-models-sync", ...)` records of sync results, empirical-429 observations, and trial-drift outcomes; replayed on `session_start`.
_Avoid_: audit log, telemetry

**B-channel vendor map**:
`B_CHANNEL_VENDOR_MAP` translating third-party vendor keys (nvidia, google) to provider ids (`free-nim`, `free-gemini`).
_Avoid_: vendor mapping, provider map
