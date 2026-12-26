- Category: API response (primary source)
- URL: https://api.cline.bot/api/v1/ai/cline/recommended-models
- Language: en

Distilled key-takeaway bullets:
- The endpoint returns a JSON object with top-level keys: `recommended`, `free`, `clinePass`, `clineCloud`.
- The `free` section contains exactly one model entry: `{ "id": "cline-free/nemotron-3.5-super-vl", "name": "cline-free/nemotron-3.5-super-vl", "description": "NVIDIA’s latest model with 120B and fast output", "tags": [] }`.
- Every model object across `recommended`, `free`, and `clinePass` carries the same four fields: `id`, `name`, `description`, `tags`.
- There are NO `contextWindow`, `contextLength`, `maxTokens`, `maxTokensPerRequest`, `contextLimit`, or similar context-window / max-tokens fields anywhere in the response.

## Relevance
This is the exact Cline API endpoint asked about. It directly answers whether the "free" section includes context window / context length / max tokens fields (it does not) and provides the full model-entry structure for the free section (id, name, description, tags only).
