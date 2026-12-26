# Google Gemini Model Context Window / Token Limit Research

## Summary

Research conducted on Google Gemini model documentation to extract per-model context window / inputTokenLimit / outputTokenLimit values.

## Pages Checked

| URL | Status | Notes |
|-----|--------|-------|
| https://ai.google.dev/models/ | JS-rendered | Content not directly accessible; requires JavaScript |
| https://ai.google.dev/gemini-api/docs/ | JS-rendered | Content not directly accessible |
| https://ai.google.dev/gemini-api/docs/models | JS-rendered | Content not directly accessible |
| https://docs.cloud.google.com/gemini/platform/models/google-models | ✅ Static HTML | Primary source for model index |
| Individual model detail pages (docs.cloud.google.com/...) | ✅ Static HTML | 15 model pages fetched with token limits |

## Key Finding: All Current Gemini Models Have 1,048,576 Token Context Window

Every Gemini model documented on the Google Cloud Vertex AI / Gemini platform has a **context window of 1,048,576 tokens** (1M tokens). The difference between models lies in the **maximum output tokens**:

### Standard Flash/Pro Models (max output: 65,536 tokens)

| Model | Model ID | Context Window | Max Output Tokens | Source |
|-------|----------|----------------|-------------------|--------|
| Gemini 2.5 Pro | `gemini-2.5-pro` | 1,048,576 | 65,536 | sources/02 |
| Gemini 2.5 Flash | `gemini-2.5-flash` | 1,048,576 | 65,536 | sources/03 |
| Gemini 2.5 Flash-Lite | `gemini-2.5-flash-lite` | 1,048,576 | 65,536 | sources/04 |
| Gemini 3 Flash | `gemini-3-flash-preview` | 1,048,576 | 65,536 | sources/05 |
| Gemini 3.1 Pro | `gemini-3.1-pro-preview` | 1,048,576 | 65,536 | sources/06 |
| Gemini 3.5 Flash | `gemini-3.5-flash` | 1,048,576 | 65,536 | sources/07 |
| Gemini 3.5 Flash-Lite | `gemini-3.5-flash-lite` | 1,048,576 | 65,536 | sources/08 |
| Gemini 3.1 Flash-Lite | `gemini-3.1-flash-lite` | 1,048,576 | 65,536 | sources/09 |
| Gemini 3.6 Flash | `gemini-3.6-flash` | 1,048,576 | 65,536 | sources/10 |
| Gemini 3.7 Flash | `gemini-3.7-flash` | 1,048,576 | 65,536 | sources/11 |
| Gemini 3.8 Flash | `gemini-3.8-flash` | 1,048,576 | 65,536 | sources/12 |

### Frontier Models (max output: 1,048,576 tokens — unified input+output limit)

| Model | Model ID | Context Window | Max Output Tokens | Source |
|-------|----------|----------------|-------------------|--------|
| Gemini Helium | `gemini-helium` | 1,048,576 | 1,048,576 | sources/13 |
| Gemini Hydrogen | `gemini-4-hydrogen` | 1,048,576 | 1,048,576 | sources/14 |
| Gemini Neon | `gemini-4-neon` | 1,048,576 | 1,048,576 | sources/15 |
| Gemini Carbon | `gemini-4-carbon` | 1,048,576 | 1,048,576 | sources/16 |
| Gemini Argon | `gemini-4-argon` | 1,048,576 | 1,048,576 | sources/17 |

Frontier models use a **unified 1,048,576-token limit across input, thinking, and output tokens**. A single foreground segment generates up to 65,536 output tokens; output can be extended up to 1,048,576 minus input tokens using long decodes / continuation tokens.

## Additional Notes

- **ai.google.dev pages**: All JavaScript-rendered; content not accessible via static fetch. The equivalent information is available on docs.cloud.google.com (Vertex AI / Gemini platform).
- **Wikipedia** (sources/18): Provides historical data for older models (Gemini 1.0 Nano-1: 32,768 context; Gemini 1.5 Pro: up to 10M context in research, 1M in production API; Gemini 3 Pro: 1M input / 64K output). Less complete than official docs for newer models.
- **All source pages** last updated 2026-12-25 UTC (except index page: 2026-12-23 UTC).
- All URLs are primary Google documentation sources.