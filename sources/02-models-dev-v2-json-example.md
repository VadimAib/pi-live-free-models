- Category: primary source (live API response)
- URL: https://models.dev/experimental/v2.0/providers/anthropic.json
- Language: JSON
- Key takeaways:
  - Concrete v2 JSON examples showing limit.context and limit.output fields:
    - `"limit":{"context":1000000,"output":128000}` (e.g. claude-fable-5, claude-opus-4-6, claude-opus-5-6)
    - `"limit":{"context":200000,"output":64000}` (e.g. claude-haiku-4-5, claude-opus-4-5)
  - Each model object includes: id, type, name, description, family, open_weights, knowledge, release_date, last_updated, modalities, capabilities, limit, cost, api, recommended_api.
  - The `limit` object contains `context` and `output` (and sometimes `input`) as top-level keys inside `limit`.
## Relevance
Provides concrete, live JSON proof that models.dev v2 returns limit.context and limit.output fields with exact field names.