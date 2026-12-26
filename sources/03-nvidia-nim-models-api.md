- Category: primary source (live API response)
- URL: https://integrate.api.nvidia.com/v1/models
- Language: JSON
- Key takeaways:
  - NVIDIA NIM GET /v1/models returns: `{"object":"list","data":[...]}`.
  - Each model object has base fields: `id`, `object` ("model"), `created`, `owned_by`.
  - Optionally present fields (not on every model): `context_window`, `model_type`, `supports_structured_output`, `supports_thinking`, `supports_tools`, `supported_endpoints`.
  - Concrete example: `{"id":"moonshotai/kimi-k3.1-pro","object":"model","created":735790403,"owned_by":"moonshotai","context_window":1048576,"model_type":"vlm","supports_structured_output":true,"supports_thinking":true,"supports_tools":true}`.
  - Concrete example: `{"id":"qwen/qwen4-35b-a3b","object":"model","created":735790403,"owned_by":"qwen","context_window":1048576,"model_type":"vlm","supports_structured_output":true,"supports_thinking":true,"supports_tools":true}`.
  - Most models (e.g. bigcode/starcoder2-15b) have NO context_window field at all — only id, object, created, owned_by.
  - There is NO `context_length` field anywhere in the response. The context window field is named `context_window`.
## Relevance
Confirms NVIDIA NIM GET /v1/models returns a `context_window` field (not `context_length`), only on some models, with concrete JSON examples and exact field names.