- Category: API reference / proto definition (primary source, fetched from googleapis/googleapis GitHub mirror) + project profile config
- URL: https://raw.githubusercontent.com/googleapis/googleapis/master/google/ai/generativelanguage/v1/model.proto
  https://generativelanguage.googleapis.com/v1beta/models (returns HTTP 403 without API key — cannot fetch live response)
- Language: en
- Key takeaways:
  - Google Gemini `Model` message (generativelanguage v1/v1beta) reports context limits as proto fields `input_token_limit = 6` ("Maximum number of input tokens allowed for this model") and `output_token_limit = 7` ("Maximum number of output tokens available for this model").
  - In JSON (proto3 camelCase mapping) these appear as `inputTokenLimit` and `outputTokenLimit`, e.g. `"inputTokenLimit": 1048576, "outputTokenLimit": 8192`.
  - These limits describe the model's generation contract, not an advertised chat context window per se; Gemini docs treat input token limit as the context ceiling.
  - The field names are `inputTokenLimit` / `outputTokenLimit` — NOT `context_length`, NOT `context_window`, NOT `limit.context`.
  - The `GET /v1beta/models` endpoint returns HTTP 403 without a valid API key; no live JSON example was obtainable. Project profile notes confirm: "returns 403 without a key and has no pricing fields."
## Relevance
Directly answers for Google Gemini: the model list response does NOT use `context_length`, `context_window`, or `limit.context`. It uses `inputTokenLimit`/`outputTokenLimit` (proto: `input_token_limit`/`output_token_limit`). These are generation-contract limits, not a flat context-window field.
