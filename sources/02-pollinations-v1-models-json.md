- Category: primary source (live Pollinations API response)
- URL: https://gen.pollinations.ai/v1/models
- Language: JSON

Key takeaways:
- Endpoint: `GET https://gen.pollinations.ai/v1/models` returns `{"object":"list","data":[...]}`.
- Each model object includes a top-level `context_length` field (numeric), e.g. `"context_length":400000` for `openai/gpt-5.4-nano`, `"context_length":1048576` for `moonshotai/kimi-k3.2-flash`, `"context_length":524288` for `upstage/solar-mini-4-5`, `"context_length":1048576` for `z-ai/glm-5.4`, `"context_length":4194304` for `subquadratic/subq-savant-1.4`.
- `max_completion_tokens` does NOT appear as a top-level numeric field on the model object. It appears in two other places:
  1. Nested under `top_provider.max_completion_tokens` (usually `null`; e.g. `"top_provider":{"max_completion_tokens":131072}` for `upstage/solar-mini-4-5`, `"top_provider":{"max_completion_tokens":262144}` for `z-ai/glm-5.4`).
  2. As a string entry inside the `supported_parameters` array (e.g. `"supported_parameters":["max_tokens","max_completion_tokens",...]`), indicating the parameter is accepted, not a value.
- Other top-level fields observed: `id`, `object`, `created`, `owned_by`, `aliases`, `category`, `community`, `tags`, `title`, `description`, `input_modalities`, `output_modalities`, `required_safety`, `supported_endpoints`, `paid_only`, `pricing`, `capabilities`, `supported_parameters`, `tools`, `reasoning`, `max_reference_images`, `health`.

## Relevance
Directly answers the Pollinations half of the task: Pollinations GET /v1/models DOES return `context_length` as a top-level field; `max_completion_tokens` is not a top-level field value (only nested under `top_provider` or listed in `supported_parameters`).
