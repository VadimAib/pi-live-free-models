- Category: Source code (project internal, pi-live-free-models/adapters/openai-list.ts)
- URL: file://F:/pi-live-free-models/adapters/openai-list.ts
- Language: en (TypeScript)
- Key takeaways:
  - The `openai-list` adapter is the standard parser for OpenAI-compatible /v1/models lists, covering OpenRouter, Kilo, Agnes, Groq, Pollinations, NIM.
  - Interface `OpenAiModel` declares these context-related fields: `context_length?: number`, `contextLength?: number`, `max_completion_tokens?: number`.
  - Adapter maps: `contextWindow: m.context_length ?? m.contextLength`, `maxTokens: m.max_completion_tokens`.
  - Supports both snake_case (`context_length`) and camelCase (`contextLength`) variants.
  - Pricing fields: `pricing.prompt`, `pricing.completion` used to determine free status; `-1` sentinel means router/dynamic (excluded).
  - Pollinations-specific: `per_user_rpm` surfaced in flags; `paid_only`, `isFree`, `mayTrainOnYourPrompts` also surfaced.
## Relevance
Core source showing how the pi-live-free-models project maps context window fields from OpenAI-compatible providers. Documents `context_length`, `contextLength`, and `max_completion_tokens` as the field names used.