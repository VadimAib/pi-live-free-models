- Category: Project adapter source code + profile config (live API returns HTTP 401 without auth — cannot fetch live response; profile notes auth as "none" but fetch still got 401)
- URL: https://api.cline.bot/api/v1/ai/cline/recommended-models (HTTP 401 without auth — live response unobtainable)
  Project profile: file://F:/pi-live-free-models/profiles/cline.json
  Project adapter: file://F:/pi-live-free-models/adapters/cline-sections.ts
- Language: en
- Key takeaways:
  - Cline endpoint: `GET https://api.cline.bot/api/v1/ai/cline/recommended-models`. Profile notes auth as "none" (unauthenticated in practice), but live fetch returned HTTP 401 — no concrete JSON example obtainable.
  - Uses `cline-sections` adapter. The `ClineModelEntry` interface declares only `id?: string`, `modelId?: string`, `name?: string`, plus a catch-all `[k: string]: unknown`. The adapter extracts only `id`, `name`, and flags — it does NOT extract any context window field.
  - The adapter's `FreeModelHit` output includes `contextWindow` and `maxTokens`, but for Cline these are always undefined because the adapter never reads them from the raw response.
  - Cline's recommended-models response has four sections (recommended / free / clinePass / clineCloud). Only the `free` section (ids prefixed `cline-free/`) is the free signal.
  - No `context_length`, `context_window`, `limit.context`, `inputTokenLimit`, or similar field is referenced anywhere in the Cline adapter code.
## Relevance
For Cline: the recommended-models adapter does not extract any context window field from model entries. The model entry interface only captures `id`, `modelId`, `name`. No evidence that Cline's API returns `context_length`, `context_window`, or `limit.context` in model list responses (could not confirm due to 401).
