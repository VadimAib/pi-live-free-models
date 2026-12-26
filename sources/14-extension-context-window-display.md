- Category: Synthesis / UX guidance research (no primary extension docs confirmed the exact UI behavior; documented gaps noted below)
- URLs:
  - https://docs.continue.dev/ (Continue extension hub; model picker/context-window display not documented)
  - https://docs.cline.bot/ (Cline docs; model picker/context-window display not documented)
  - https://console.groq.com/docs/models (Groq model table shows CONTEXT WINDOW (TOKENS) + MAX COMPLETION TOKENS columns as a reference UI pattern)
  - https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties (OpenRouter sorts models by `context-high-to-low`, indicating context length is treated as a comparable, filterable catalog attribute)
- Language: en
- Key takeaways:
  - Direct observation of how specific AI coding assistant extensions (Continue, Cline, Cursor, Aider, Zed) render "context window: unknown vs estimated vs confirmed" was NOT obtainable from their public documentation during this research — Continue and Cline docs describe model selection by provider/model ID but do not document context-window display in the model picker or settings.
  - Confirmed reference UI patterns from provider catalogs: Groq's model table renders context window as a plain integer column (`CONTEXT WINDOW (TOKENS)`, e.g. 131,072) alongside `MAX COMPLETION TOKENS`; OpenRouter treats context length as a first-class sortable/filterable attribute (`context-high-to-low` sort, `context` min filter).
  - Because provider APIs disagree on whether and how context window is reported (see sources/13), extensions that aggregate multiple providers will frequently have unknown or estimated values and need a consistent unknown-state UI.
## Relevance
Establishes that extension-level display guidance must be derived from first principles (provider field variability + missing values) rather than copied from a documented extension pattern; the provider catalog tables (Groq, OpenRouter) are the closest confirmed reference for how context window is shown when known.
