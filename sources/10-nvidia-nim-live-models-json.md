- Category: Live API response (primary source, fetched from integrate.api.nvidia.com)
- URL: https://integrate.api.nvidia.com/v1/models
- Language: en
- Key takeaways:
  - Live `GET /v1/models` on NVIDIA NIM (integrate.api.nvidia.com) returned `{"object":"list","data":[...]}` with mostly sparse model objects: `{"id":"google/gemma-3-12b-it","object":"model","created":735790403,"owned_by":"google"}` — no context window field on the majority of entries.
  - Some entries DO carry a `context_window` field: e.g. `"id":"moonshotai/kimi-k3.1-pro","object":"model","created":735790403,"owned_by":"moonshotai","context_window":1048576,"model_type":"vlm","supports_structured_output":true,"supports_thinking":true,"supports_tools":true` and `"id":"qwen/qwen4-35b-a3b","object":"model","created":735790403,"owned_by":"qwen","context_window":1048576,...`.
  - Additional NIM-specific fields seen: `model_type` ("vlm"), `supports_structured_output`, `supports_thinking`, `supports_tools`, `supported_endpoints` (e.g. `["/v1/decisions","/v1/systemone"]`).
  - Context window reporting is inconsistent across models in the same list — some have `context_window`, most do not.
## Relevance
Contradicts the prior project note (sources/02) that NIM's /v1/models carries no context information: live data shows `context_window` present on at least some models (kimi-k3.1-pro, qwen4-35b-a3b with 1,048,576). Field name observed: `context_window` (snake_case), distinct from OpenRouter's `context_length` and Pollinations' `context_length`. Confirms no industry standard: NIM uses `context_window`, sparsely populated.
