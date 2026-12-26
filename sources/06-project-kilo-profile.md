- Category: Source code (project internal, pi-live-free-models/profiles/kilo.json)
- URL: file://F:/pi-live-free-models/profiles/kilo.json
- Language: en (JSON)
- Key takeaways:
  - Kilo AI Gateway profile explicitly configures context field mapping in `catalog.extra`:
    - `"contextField": "context_length"`
    - `"maxTokensField": "max_completion_tokens"`
    - `"paramsField": "supported_parameters"`
    - `"privacyField": "mayTrainOnYourPrompts"`
  - Uses `openai-list` adapter with `auth: "none"` endpoint `https://ai-gateway.kilo.ai/api/v1/models`.
  - Free signals: `price-zero`, `suffix:free`, `isFree`, `scope:per-ip`, `scope:per-account`.
  - Quota class: `empirical-429` (observed ceiling, never invented).
## Relevance
Shows Kilo AI uses `context_length` and `max_completion_tokens` fields, explicitly configured in the profile's extra config. Demonstrates the pattern of provider-specific field mapping.