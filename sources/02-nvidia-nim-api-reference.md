- Category: primary source (official documentation)
- URL: https://docs.nvidia.com/nim/large-language-models/reference/api-reference
- Language: en

Distilled key takeaways:
- The NVIDIA NIM self-hosted container exposes GET /v1/models to list models currently loaded and available for inference.
- Management endpoints include GET /v1/metadata ("Deployment metadata including active profile, model info, and license"), GET /v1/version, GET /v1/license, GET /v1/manifest, GET /v1/health/live, GET /v1/health/ready.
- The documentation does not describe a `context_window` field in the /v1/models response schema.
- There is no per-model detail endpoint documented that returns context window information.
- The cloud API (integrate.api.nvidia.com) returned HTTP 404 for /v1/metadata, /openapi.json, and /docs.

## Relevance
This documentation describes the NIM API surface. It confirms there is no documented alternative endpoint or field for context window information beyond what /v1/models returns, and the cloud API does not expose /v1/metadata.