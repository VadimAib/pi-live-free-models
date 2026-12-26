# Source: Groq Supported Models Page

- Category: primary-source
- URL: https://console.groq.com/docs/models
- Language: en

## Key Findings

The page contains three model tables:
1. **Production Models** — table with 7 columns
2. **Preview Models** — table with 7 columns (same headers)
3. **Deprecated Models** — section with no table content visible

### Column Headers (exact text, left to right)

| Index | Header |
|---|---|
| 0 | MODEL ID |
| 1 | SPEED (T/SEC) |
| 2 | PRICE PER 1M TOKENS |
| 3 | RATE LIMITS (DEVELOPER PLAN) |
| 4 | CONTEXT WINDOW (TOKENS) |
| 5 | MAX COMPLETION TOKENS |
| 6 | MAX FILE SIZE |

**CONTEXT WINDOW (TOKENS) is column index 4 (0-indexed), the 5th column.**

### Example Rows — Production Models

| Model ID | Speed | Price | Rate Limits | Context Window | Max Completion | Max File Size |
|---|---|---|---|---|---|---|
| llama-3.1-8b-instant | 560 | ContactSales | ContactSales | 131,072 | 131,072 | - |
| llama-3.3-70b-versatile | 280 | ContactSales | ContactSales | 131,072 | 32,768 | - |
| openai/gpt-oss-120b | 500 | $0.33 input$0.71 output | 250K TPM1K RPM | 131,072 | 65,536 | - |
| openai/gpt-oss-20b | 1000 | $0.17 input$0.36 output | 250K TPM1K RPM | 131,072 | 65,536 | - |
| whisper-large-v3 | - | $0.111 per hour | 200K ASH300 RPM | - | - | 100 MB |
| whisper-large-v3-turbo | - | $0.04 per hour | 400K ASH400 RPM | - | - | 100 MB |

### Example Rows — Preview Models

| Model ID | Speed | Price | Rate Limits | Context Window | Max Completion | Max File Size |
|---|---|---|---|---|---|---|
| canopylabs/orpheus-arabic-saudi | - | $40.00 per 1M characters | 50K TPM250 RPM | 4,000 | 50,000 | - |
| canopylabs/orpheus-v1-english | - | $22.00 per 1M characters | 50K TPM250 RPM | 4,000 | 50,000 | - |
| meta-llama/llama-prompt-guard-2-22m | - | $0.03 input$0.03 output | 30K TPM100 RPM | 512 | 512 | - |
| meta-llama/llama-prompt-guard-2-86m | - | $0.04 input$0.04 output | 30K TPM100 RPM | 512 | 512 | - |
| meta-models/muse-spark-open | 350 | ContactSales | ContactSales | 131,072 | 131,072 | - |
| minimaxai/minimax-m2.7 | 260 | ContactSales | ContactSales | 196,608 | 131,072 | - |
| openai/gpt-oss-safeguard-20b | 1000 | $0.17 input$0.36 output | 150K TPM1K RPM | 131,072 | 65,536 | - |
| qwen/qwen3.8-27b | 450 | $0.80 input$4.00 output | 250K TPM1K RPM | 131,072 | 16,384 | 20 MB |

## Limitation

The web fetch tool returned rendered Markdown, not raw HTML. CSS class names, data attributes, and inline styles on `<table>`, `<tr>`, `<th>`, `<td>` elements are **not visible** in this output. To obtain raw HTML with class names/data attributes, the page would need to be fetched with a tool that returns unprocessed HTML source.
