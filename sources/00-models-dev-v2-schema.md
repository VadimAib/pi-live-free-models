- Category: primary source (GitHub repo source code)
- URL: https://raw.githubusercontent.com/anomalyco/models.dev/dev/packages/core/src/schema-v2.ts
- Language: TypeScript
- Key takeaways:
  - The models.dev v2 `LimitV2` schema explicitly defines `context`, `input`, and `output` fields (all optional numbers), plus `request_bytes`, `image`, and `pdf`.
  - Exact field names: `limit.context`, `limit.input`, `limit.output`.
  - The `ModelV2` schema includes `limit: LimitV2.optional()`.
  - The `toModelV2` generator function populates `limit.context`, `limit.input`, and `limit.output` from v1 fields.
  - Source repo: anomalyco/models.dev (branch `dev`), packages/core/src/schema-v2.ts.
## Relevance
Confirms that OpenCode's models.dev v2 format DOES return limit.context and limit.output fields, with exact field names and schema definitions.