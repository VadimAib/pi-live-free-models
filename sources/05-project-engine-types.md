- Category: Source code (project internal, pi-live-free-models/lib/types.ts and lib/engine.ts)
- URL: file://F:/pi-live-free-models/lib/types.ts, file://F:/pi-live-free-models/lib/engine.ts
- Language: en (TypeScript)
- Key takeaways:
  - `FreeModelHit` interface has `contextWindow?: number` and `maxTokens?: number` — both optional.
  - `ProviderModelEntry` interface has required `contextWindow: number` and `maxTokens: number` (filled by engine mapping).
  - Engine `toProviderModel()` function: when `contextWindow` is undefined, defaults to `128_000`; when `maxTokens` is undefined, defaults to `8_192`. Comment says: "Unknowns get conservative defaults: 128k context / 8k output — the pi-free convention is NOT copied; these are our own seed defaults, replaced by live catalog fields when present."
  - `FreeModelHit.flags` is a `Record<string, unknown>` for vendor-specific fields (isFree, per_user_rpm, supportedParameters, usdPerM, staticTable, trialPrice, etc.).
## Relevance
Defines the internal data model for context windows and the conservative defaults used when a provider does not report context window: 128k context / 8k max tokens. Also shows the optional nature of contextWindow in FreeModelHit.