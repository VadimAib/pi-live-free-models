- Category: primary source (live API response)
- URL: https://integrate.api.nvidia.com/v1/models
- Language: en

Distilled key takeaways:
- The GET /v1/models endpoint returns a JSON object with "object": "list" and a "data" array of model objects.
- Total models in response: 31.
- Only 2 models include the `context_window` field:
  1. moonshotai/kimi-k3.1-pro — context_window: 1048576
  2. qwen/qwen4-35b-a3b — context_window: 1048576
- Both models with context_window also include: model_type: "vlm", supports_structured_output: true, supports_thinking: true, supports_tools: true.
- The remaining 29 models do NOT have a context_window field.
- Some models have a `supported_endpoints` field instead (nvidia/nemotron-3.5-decision-8b, perplexity-ai/pplx-decider-v1.3).
- All model objects include: id, object, created, owned_by.

## Relevance
This is the direct API response from the NVIDIA NIM cloud models endpoint. It is the primary source for determining which models include context_window and which do not.