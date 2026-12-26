- Category: API documentation (primary source, fetched from developers.openai.com)
- URL: https://developers.openai.com/api/reference/resources/models/methods/list
- Language: en
- Key takeaways:
  - OpenAI `GET /v1/models` response does NOT include any context window field.
  - Model object fields: `id`, `object` ("model"), `created` (unix timestamp), `owned_by`, `shutdown_date`.
  - No `context_length`, `contextLength`, `max_completion_tokens`, or similar fields in the list response.
  - Context window info must be obtained from elsewhere (model docs, separate endpoints, or hardcoded knowledge).
## Relevance
Primary source for OpenAI /v1/models response format. Confirms OpenAI does not report context window in the models list — important contrast with OpenRouter and Kilo which do.