- Category: Project profile config + adapter source code (live API returns HTTP 401 without auth — cannot fetch live response)
- URL: https://apihub.agnes-ai.com/v1/models (HTTP 401 without bearer token — live response unobtainable)
  Project profile: file://F:/pi-live-free-models/profiles/agnes.json
  Project adapter: file://F:/pi-live-free-models/adapters/openai-list.ts
- Language: en
- Key takeaways:
  - Agnes AI base URL: `https://apihub.agnes-ai.com/v1`. Catalog endpoint: `GET https://apihub.agnes-ai.com/v1/models`. Uses `openai-list` adapter (OpenAI-compatible model list shape: `{ "data": [...] }`).
  - The `openai-list` adapter interface declares optional fields `context_length?: number` and `contextLength?: number` on each model object, and maps them to `contextWindow: m.context_length ?? m.contextLength`. This means the adapter IS designed to read context window from Agnes responses IF the provider sends them.
  - However, the live endpoint returns HTTP 401 without authentication, so no concrete JSON example from Agnes was obtainable. It is unconfirmed whether Agnes actually populates `context_length`/`contextLength` in its model list responses.
  - The profile's free filter uses `static-table` mode (cross-checks against wiki.agnes-ai.com pricing table), not price fields in the API response.
## Relevance
For Agnes AI: the adapter supports reading `context_length` or `contextLength` fields, but the live API is auth-gated (401) and no concrete JSON example was obtained. Cannot confirm from live data whether Agnes returns these fields.
