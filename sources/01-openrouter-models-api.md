- Category: API documentation (primary source, fetched from openrouter.ai/docs)
- URL: https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties
- Language: en
- Key takeaways:
  - OpenRouter `GET /api/v1/models` returns a `data` array of model objects.
  - Each model object has a top-level `context_length` field (e.g., 8192 for GPT-4).
  - Also has `top_provider` sub-object with its own `context_length` and `max_completion_tokens` fields.
  - Example: `"context_length": 8192`, `"top_provider": {"context_length": 8192, "is_moderated": true, "max_completion_tokens": 4096}`.
  - Other fields: `architecture`, `canonical_slug`, `created`, `default_parameters`, `description`, `endpoints`, `expiration_date`, `id`, `is_open_weight`, `knowledge_cutoff`, `links`, `name`, `per_request_limits`, `pricing`, `supported_parameters`, `supported_voices`.
## Relevance
Primary source showing OpenRouter's use of `context_length` (top-level and inside `top_provider`) plus `max_completion_tokens` in `top_provider`. This is one of the few providers that explicitly reports context window in /v1/models-equivalent endpoint.