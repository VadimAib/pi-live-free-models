- Category: Synthesis of primary sources (OpenAI docs, OpenRouter docs, NIM live API, Gemini proto, Pollinations live API, Groq docs)
- URLs:
  - https://developers.openai.com/api/reference/resources/models/methods/list
  - https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties
  - https://integrate.api.nvidia.com/v1/models
  - https://raw.githubusercontent.com/googleapis/googleapis/master/google/ai/generativelanguage/v1/model.proto
  - https://gen.pollinations.ai/v1/models
  - https://console.groq.com/docs/models
- Language: en
- Key takeaways:
  - Field names observed for context-window-like metadata across providers:
    * OpenAI /v1/models: NONE — model objects are `id`, `object`, `created`, `owned_by`, `shutdown_date`; context window is not reported in the list response at all.
    * OpenRouter /api/v1/models: `context_length` (top-level int, e.g. 8192) plus `top_provider.context_length` and `top_provider.max_completion_tokens` (e.g. `"top_provider":{"context_length":8192,"is_moderated":true,"max_completion_tokens":4096}`).
    * NVIDIA NIM /v1/models: `context_window` (int, e.g. 1048576) on only some models; most entries lack it; sibling fields `model_type`, `supports_structured_output`, `supports_thinking`, `supports_tools`.
    * Google Gemini `Model` resource: `input_token_limit` / `output_token_limit` (JSON `inputTokenLimit` / `outputTokenLimit`) — generation-contract limits rather than an advertised chat context window.
    * Pollinations /v1/models: `context_length` (top-level int) plus `top_provider.max_completion_tokens`.
    * Groq: context window documented in HTML model table (`CONTEXT WINDOW (TOKENS)`, `MAX COMPLETION TOKENS`) and `max_completion_tokens` is a request parameter; models-list JSON schema unconfirmed (auth-gated endpoint).
  - There is NO industry standard for reporting context window in API model lists. Providers disagree on field name (`context_length`, `context_window`, `contextLength`, `inputTokenLimit`/`outputTokenLimit`), placement (top-level vs. nested under `top_provider`/`limit`), whether the field is optional/sparse (NIM) or universal (OpenRouter, Pollinations), and whether the list endpoint reports it at all (OpenAI: no).
  - Related but distinct fields seen: `max_completion_tokens` (request cap / provider cap), `max_output_tokens`, `max_tokens` (deprecated), `limit.context` (not observed in these providers but cited in the task as a known variant).
## Relevance
Directly answers the core question: specific JSON field examples per provider and confirmation that no industry standard exists. Any adapter (e.g. for pi-live-free-models) must normalize per-provider fields and tolerate missing/unknown values rather than assuming a single canonical field.
