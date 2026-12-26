- Category: Source code (project internal, pi-live-free-models/profiles/*.json)
- URL: file://F:/pi-live-free-models/profiles/openrouter.json, file://F:/pi-live-free-models/profiles/groq.json, file://F:/pi-live-free-models/profiles/pollinations.json, file://F:/pi-live-free-models/profiles/gemini.json
- Language: en (JSON)
- Key takeaways:
  - OpenRouter: `openai-list` adapter, `auth: "none"`, endpoint `https://openrouter.ai/api/v1/models`, free signals `price-zero`, `suffix:free`, `sentinel-exclude:-1`. Quota: live-counter for `free_model_daily_requests` (limit 1000 req/day UTC).
  - Groq: `openai-list` adapter, `auth: "bearer"`, endpoint `https://api.groq.com/openai/v1/models`. Profile note: "no pricing fields in /v1/models - live model-id discovery only". Free filter uses static-table from Groq docs models page. Quota class: response-headers (x-ratelimit-limit-requests, etc.).
  - Pollinations: `openai-list` adapter, `auth: "bearer"`, endpoint `https://gen.pollinations.ai/v1/models`. Free signals: `price-zero`, `suffix:free`, `paid-only-false`. Extra: rateLimitField `per_user_rpm`. Quota: reset-rolling-24h limit 2000 req/24h/account.
  - Gemini: `b-channel` adapter (endpoint null), discovery via B-channel (modelgrep/freellm). Profile note: "GET /v1beta/models returns 403 without a key and has no pricing fields". Quota class: none (unpublished free tier limits).
## Relevance
Shows how each provider profile configures the adapter and what context-related fields are expected. OpenRouter and Pollinations use openai-list (context_length/contextLength/max_completion_tokens). Groq uses openai-list but has no pricing/context fields in its /v1/models. Gemini uses B-channel third-party catalogs.