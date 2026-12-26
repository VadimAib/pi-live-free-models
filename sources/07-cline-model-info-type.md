- Category: source code
- URL: https://raw.githubusercontent.com/cline/cline/main/sdk/packages/shared/src/llms/model-info.ts
- Language: en

Key takeaways:
- Defines the `ModelInfo` schema used across Cline packages.
- Fields include:
  - `contextWindow`: number (optional) — provider-reported context budget
  - `maxTokens`: number (optional) — provider-reported output-token budget
  - `maxInputTokens`: number (optional) — prompt/input-token budget
- The catalog README (src/catalog/README.md) explains that these fields come from models.dev `limit` fields:
  - `limit.context` → `contextWindow`
  - `limit.input` → `maxInputTokens`
  - `limit.output` → `maxTokens`

## Relevance
Defines the type structure for model context window data in Cline's SDK. Explains how contextWindow/maxTokens/maxInputTokens map from models.dev source data.