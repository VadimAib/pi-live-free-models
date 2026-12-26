- Category: Source code (project internal, pi-live-free-models/lib/engine.ts, syncBChannel function)
- URL: file://F:/pi-live-free-models/lib/engine.ts
- Language: en (TypeScript)
- Key takeaways:
  - B-channel sync fetches from modelgrep.com, freellm.net, freellms.github.io as mutual fallbacks.
  - Context window mapping from third-party catalog entries: `contextWindow: typeof m.contextWindow === "number" ? m.contextWindow : typeof m.context === "number" ? m.context : undefined`.
  - Tries `contextWindow` first, then falls back to `context` field.
  - maxTokens: `typeof m.maxTokens === "number" ? m.maxTokens : undefined`.
  - Third-party catalogs use `contextWindow` or `context` (flat number fields), not nested objects.
## Relevance
Shows how third-party B-channel catalogs (modelgrep, freellm) report context windows — using `contextWindow` or `context` flat number fields. This is a fourth naming convention alongside `context_length`, `contextLength`, and `limit.context`.