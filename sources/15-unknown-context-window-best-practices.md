- Category: UX best-practice synthesis (derived from provider research in sources/09–14; not from a single external style guide)
- Language: en
- Key takeaways:
  - Since no provider standard exists and several major APIs omit context window entirely (OpenAI /v1/models) or report it sparsely (NIM `context_window` on some models only), an extension must define behavior for three states: CONFIRMED (provider-reported value), ESTIMATED (derived from model family/knowledge cutoff, not live API), UNKNOWN (no source available).
  - CONFIRMED display: show the raw integer with a unit and a source hint, e.g. "Context window: 131,072 tokens (provider)". Right-align numbers in tables; allow sorting/filtering (OpenRouter precedent: `context-high-to-low`, min `context` filter).
  - ESTIMATED display: visually distinguish from confirmed values — e.g. "~128K tokens (est.)" or "≈ 128K · estimated" with a subtle tooltip: "Estimated from model family; not reported by the provider API." Never present estimates as exact integers without the estimate marker.
  - UNKNOWN display: show a neutral placeholder rather than blank or zero — e.g. "—", "Unknown", or "Context window not reported by provider". Avoid showing 0 or ∞. Do not hide the model entirely; surface it with the placeholder and optionally a "Learn more" link to provider docs.
  - Do not conflate `context_length` with `max_completion_tokens`/`max_output_tokens`: context window is the total input+output ceiling; completion cap is output-only. Label each field explicitly (e.g. "Context window" vs "Max completion tokens").
  - When aggregating multiple providers for one model (OpenRouter/Pollinations `top_provider` pattern), prefer the top/primary provider's value but note per-provider variance; if providers disagree, show a range or the minimum (conservative) and indicate uncertainty.
  - Let users override: provide an editable "context window" field in model settings so users can correct provider omissions (important for local/OpenAI-compatible endpoints where the list response has no context field).
  - Accessibility/l10n: use locale-aware number formatting (131,072 vs 131.072) and keep unit label ("tokens") adjacent to every value.
## Relevance
Concrete, actionable display rules for the "unknown context window" state and the confirmed/estimated distinction, grounded in the observed provider field fragmentation. Relevant to pi-live-free-models adapters and any model-picker UI built on top of the catalog.
