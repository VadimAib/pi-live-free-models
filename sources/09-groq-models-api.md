- Category: API documentation (primary source, fetched from console.groq.com)
- URL: https://console.groq.com/docs/models
- Language: en
- Key takeaways:
  - Groq exposes an OpenAI-compatible model catalog at `GET https://api.groq.com/openai/v1/models` (returned HTTP 401 without credentials during this research, so the exact JSON response schema could not be inspected live).
  - Groq docs show a human-readable model table with explicit columns: `MODEL ID`, `SPEED (T/SEC)`, `PRICE PER 1M TOKENS`, `RATE LIMITS (DEVELOPER PLAN)`, `CONTEXT WINDOW (TOKENS)`, `MAX COMPLETION TOKENS`, `MAX FILE SIZE`. Example row: `llama-3.3-70b-versatile` — context window 131,072 tokens, max completion 32,768.
  - Groq's chat/completions request uses `max_completion_tokens` (replacing deprecated `max_tokens`); docs note "The total length of input tokens and generated tokens is limited by the model's context length."
  - The models-list JSON field names are unconfirmed; because the endpoint is OpenAI-compatible (`/openai/v1/models`) it may follow OpenAI's sparse model object (`id`, `object`, `created`, `owned_only`/`owned_by`) without a context window field — but this was not directly verified.
## Relevance
Adds Groq to the provider comparison: Groq documents context window in its HTML model table and uses `max_completion_tokens` in requests, but the `GET /openai/v1/models` JSON response schema (and whether it carries a context field) was not directly observable due to auth requirement. Relevant for adapters that must decide where to source context-window metadata (API response vs. docs/table vs. hardcoded profile).
