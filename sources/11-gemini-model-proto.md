- Category: API reference / proto definition (primary source, fetched from googleapis/googleapis GitHub mirror)
- URL: https://raw.githubusercontent.com/googleapis/googleapis/master/google/ai/generativelanguage/v1/model.proto
- Language: en
- Key takeaways:
  - Google Gemini `Model` message (generativelanguage v1) reports context limits as `input_token_limit = 6` ("Maximum number of input tokens allowed for this model") and `output_token_limit = 7` ("Maximum number of output tokens available for this model").
  - Other fields: `name` (resource name `models/{model}`), `base_model_id`, `version`, `display_name`, `description`, `supported_generation_methods`, `temperature`, `max_temperature`, `top_p`, `top_k`, `thinking` (bool).
  - In JSON (proto3 camelCase mapping) these appear as `inputTokenLimit` and `outputTokenLimit`, e.g. `"inputTokenLimit": 1048576, "outputTokenLimit": 8192`.
  - These limits describe the model's generation contract, not necessarily the advertized chat context window; Gemini docs treat input token limit as the context ceiling.
## Relevance
Provides Google Gemini's field names: `inputTokenLimit` / `outputTokenLimit` (proto: `input_token_limit` / `output_token_limit`). Another distinct field-name variant, confirming fragmentation: OpenAI omits context from /v1/models; OpenRouter uses `context_length`; NIM uses `context_window` (sparse); Gemini uses `inputTokenLimit`/`outputTokenLimit`; Pollinations uses `context_length` plus `top_provider.max_completion_tokens`.
