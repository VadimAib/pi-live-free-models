- Category: API documentation (primary source, fetched from docs.nvidia.com)
- URL: https://docs.nvidia.com/nim/large-language-models/reference/api-reference
- Language: en
- Key takeaways:
  - NVIDIA NIM exposes an OpenAI-compatible inference API including `GET /v1/models`.
  - The /v1/models endpoint lists models "currently loaded and available for inference."
  - The docs do not explicitly document the response schema fields for /v1/models; they refer to the interactive OpenAPI explorer at `/docs` on the running container and to vLLM/SGLang backend documentation.
  - NIM is OpenAI-compatible, so the response likely follows OpenAI's /v1/models format (which does NOT include context_length).
  - Profile in pi-live-free-models notes: "no-key listing works but has NO free flag" — discovery done via B-channel (modelgrep/freellm), not direct NIM API.
## Relevance
Shows NVIDIA NIM uses OpenAI-compatible /v1/models but does not document context window fields. The pi-live-free-models project discovers NIM free models via B-channel third-party catalogs, not from NIM's own API response.