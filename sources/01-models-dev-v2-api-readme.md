- Category: primary source (project README)
- URL: https://raw.githubusercontent.com/anomalyco/models.dev/dev/README.md
- Language: Markdown
- Key takeaways:
  - Experimental v2 catalog API endpoint: `https://models.dev/experimental/v2.0/api.json` (supports `?type=chat`, `?include=openai-codex,openai-chatgpt,google-ai-plan` filters).
  - Per-provider shards: `https://models.dev/experimental/v2.0/providers/{id}.json` returns that provider's complete v2 object.
  - The v1 API response fields documented include: `limit.context` (Maximum context window, tokens), `limit.input` (Maximum input tokens), `limit.output` (Maximum output tokens).
  - TOML file example shows `[limit]` section with `context = 400_000`, `input = 272_000`, `output = 128_000`.
## Relevance
Confirms the models.dev v2 API endpoint URLs and documents limit.context / limit.input / limit.output as API response fields.