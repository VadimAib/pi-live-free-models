- Category: primary source (official Groq TypeScript SDK type definitions, generated from OpenAPI spec by Stainless)
- URL: https://github.com/groq/groq-typescript/raw/refs/heads/main/src/resources/models.ts
- Language: TypeScript

Key takeaways:
- Groq `GET /openai/v1/models` is implemented in the `Models.list()` method (returns `APIPromise<ModelListResponse>`).
- The `Model` interface declares exactly four fields: `id: string`, `created: number`, `object: 'model'`, `owned_by: string`.
- `ModelListResponse` declares: `data: Array<Model>`, `object: 'list'`.
- There is NO `context_length`, `context_length` (duplicate), or `max_completion_tokens` field on the model object — confirmed absent from the type definition.
- The live endpoint `https://api.groq.com/openai/v1/models` returns HTTP 401 without an API key (could not retrieve live JSON, but the SDK types are authoritative for the response schema).

## Relevance
Directly answers the Groq half of the task: Groq GET /v1/models does NOT return any context window field. Exact field names present: `id`, `created`, `object`, `owned_by` (on each model), plus `data` and `object` on the list wrapper.
