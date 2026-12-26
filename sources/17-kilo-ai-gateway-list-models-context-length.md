- Category: API reference / documentation
- URL: https://kilo.ai/docs/gateway/api-reference (section "List models")
- Language: English

Key takeaways:
- Kilo AI Gateway base URL: `https://ai-gateway.kilo.ai/api/v1`
- Endpoint: `GET /models` (i.e. `GET https://ai-gateway.kilo.ai/api/v1/models`). No authentication required.
- Section title in API reference: "List models — Retrieve the list of available models."
- Response is an OpenAI-compatible model list: `{ "data": [ {...} ] }`
- Concrete example model object from docs (model `anthropic/claude-sonnet-4.5`):
  {
    "id": "anthropic/claude-sonnet-4.5",
    "object": "model",
    "created": 1739000000,
    "owned_by": "anthropic",
    "name": "Claude Sonnet 4.5",
    "context_length": 200000,
    "pricing": { "prompt": "0.000003", "completion": "0.000015" }
  }
- Per-model context-window field name: `context_length` (number, tokens). Example value: 200000.
- Other per-model fields: `id`, `object`, `created`, `owned_by`, `name`, `pricing` (prompt/completion).
- Docs text: "This returns model information including pricing, context window, and supported features."
- The `GET /models-by-provider` endpoint returns the same per-model fields, "including `id`, `name`, `context_length`, and `pricing`".
- `max_completion_tokens` is NOT mentioned anywhere in the `GET /models` list response schema or example.

## Relevance
Directly answers: Kilo AI GET /api/v1/models returns `context_length` (not `max_completion_tokens`) for each model. Exact field name: `context_length`. Concrete JSON example captured from official docs (anthropic/claude-sonnet-4.5, context_length 200000). OpenAI-compatible model list shape.
