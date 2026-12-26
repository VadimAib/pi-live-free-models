- Category: API reference / documentation
- URL: https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties
- Language: English

Key takeaways:
- Endpoint: `GET https://openrouter.ai/api/v1/models` (Authorization: Bearer token required)
- Official docs page: "List all models and their properties"
- Response envelope: `{ "data": [ {...} ] }`
- Each model object includes a top-level `context_length` field (number, tokens). Concrete example from docs: `"context_length": 8192` on model `openai/gpt-4`.
- Full example model object fields include: `architecture`, `canonical_slug`, `context_length`, `created`, `default_parameters`, `description`, `endpoints`, `expiration_date`, `id`, `is_open_weight`, `knowledge_cutoff`, `links`, `name`, `per_request_limits`, `pricing`, `supported_parameters`, `supported_voices`, `top_provider`.
- `top_provider` is a nested object that ALSO carries its own `context_length` (e.g. `"top_provider": { "context_length": 8192, "is_moderated": true, "max_completion_tokens": 4096 }`). The `max_completion_tokens` here is provider-level, not a per-model top-level field.
- The docs text explicitly states the endpoint returns models "with their pricing, context length, modalities, and supported parameters".
- Query filter `context` (minimum context length, tokens) exists, confirming `context_length` is the canonical context-window field.
- No top-level `max_completion_tokens` field on each model in the list response; only `context_length` at model level.

## Relevance
Directly answers: OpenRouter GET /api/v1/models DOES return a `context_length` field for each model (top-level per-model field, plus nested `top_provider.context_length`). Exact field name: `context_length`. Concrete JSON example captured from official docs (openai/gpt-4, context_length 8192).
