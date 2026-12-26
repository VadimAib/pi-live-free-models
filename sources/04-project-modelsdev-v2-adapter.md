- Category: Source code (project internal, pi-live-free-models/adapters/modelsdev-v2.ts)
- URL: file://F:/pi-live-free-models/adapters/modelsdev-v2.ts
- Language: en (TypeScript)
- Key takeaways:
  - The `modelsdev-v2` adapter parses models.dev v2 catalog entries (used by OpenCode).
  - Interface `ModelsDevModel` declares: `limit?: { context?: number; output?: number }`.
  - Adapter maps: `contextWindow: m.limit?.context`, `maxTokens: m.limit?.output`.
  - Free determination: both `cost.text.input.price === 0` AND `cost.text.output.price === 0` must hold.
  - Corroborating free signal: `"-free"` in id or name (`freeByName` flag).
## Relevance
Shows the `limit.context` / `limit.output` nested field pattern used by models.dev/OpenCode for context window reporting. Contrasts with the flat `context_length` used by OpenAI-compatible providers.