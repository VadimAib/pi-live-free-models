/**
 * Manual max output token overrides for models whose provider API does not
 * report `max_completion_tokens` / `output_token_limit` / `limit.output`,
 * e.g. because the catalog page requires JS rendering or the /v1/models
 * list omits the field (OpenRouter, Cline, Pollinations, …).
 *
 * Key: "providerId/modelId" (matches the overrideKey used in `toProviderModel`).
 * Values are taken from live provider sources where available; only when no
 * source reports the value is a conservative estimate used.
 * Source: D16 exception — hardcoding is a last resort when the provider is silent.
 */

export interface MaxTokensOverride {
  maxTokens: number;
  /** Where the number came from (docs, known provider limit, manual estimate). */
  source: string;
}

export const MAX_TOKENS_OVERRIDES: Record<string, MaxTokensOverride> = {
  // ==================================================================
  // Cline — recommended-models API returns id/name/description/tags only [01].
  // No context/max-tokens fields anywhere in the response.
  // Cline free models are IDE/CLI-only, not callable via Pi API [138][141].
  // ==================================================================
  "free-cline/cline-free/nemotron-3.5-super-vl": {
    maxTokens: 4096,
    source: "max-tokens-overrides (manual estimate; Cline API silent, no limit fields)",
  },

  // ==================================================================
  // DeepSeek — /v1/models does not report max_completion_tokens [44].
  // Values from DeepSeek API docs: deepseek-chat and deepseek-reasoner
  // both have max_output_tokens = 8192.
  // ==================================================================
  "free-deepseek/deepseek-chat": {
    maxTokens: 8192,
    source: "DeepSeek API docs (deepseek-chat max_output_tokens) [44]",
  },
  "free-deepseek/deepseek-reasoner": {
    maxTokens: 8192,
    source: "DeepSeek API docs (deepseek-reasoner max_output_tokens) [44]",
  },

  // ==================================================================
  // Kilo AI Gateway — openai-list adapter reads m.max_completion_tokens,
  // but Kilo /v1/models often omits it for free models.
  // Value confirmed from modelgrep API max_output [158].
  // This model has confirmed reasoning level "medium" (reasoning-overrides.ts),
  // so thinking tokens consume part of the output budget — 8192 is too low.
  // ==================================================================
  "free-kilo/nvidia/nemotron-3.5-super-vl:free": {
    maxTokens: 131072,
    source: "modelgrep API max_output (nvidia/nemotron-3.5-super-vl:free) [158]",
  },

  // ==================================================================
  // NVIDIA NIM — discovers models via B-channel (modelgrep/freellm), not direct
  // NVIDIA API [86]. B-channel entries often omit max_completion_tokens.
  // Values confirmed from modelgrep API max_output [158].
  // ==================================================================
  "free-nim/nvidia/nemotron-3.5-super-vl:free": {
    maxTokens: 131072,
    source: "modelgrep API max_output (nvidia/nemotron-3.5-super-vl:free) [158]",
  },
  "free-nim/nvidia/nemotron-3.5-lightning:free": {
    maxTokens: 65536,
    source: "modelgrep API max_output (nvidia/nemotron-3.5-lightning:free) [158]",
  },
  "free-nim/nvidia/nemotron-3-ultra-550b-a55b:free": {
    maxTokens: 65536,
    source: "modelgrep API max_output (nvidia/nemotron-3-ultra-550b-a55b:free) [158]",
  },
  "free-nim/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free": {
    maxTokens: 65536,
    source: "modelgrep API max_output (nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free) [158]",
  },

  // ==================================================================
  // Infron — max_completion_tokens may be omitted in /v1/models.
  // Values from Infron model pages verified via live check [137].
  // ==================================================================
  "free-infron/qwen/qwen4-35b-a3b-uncensored:free": {
    maxTokens: 262144,
    source: "Infron model page max output (qwen/qwen4-35b-a3b-uncensored:free) [137]",
  },
  "free-infron/qwen/qwen4-35b-a3b-cyber:free": {
    maxTokens: 131072,
    source: "Infron model page max output (qwen/qwen4-35b-a3b-cyber:free) [137]",
  },

  // ==================================================================
  // Pollinations — max_completion_tokens is not a top-level field [02].
  // top_provider.max_completion_tokens is null for most models.
  // Values below confirmed from modelgrep API max_output [158].
  // ==================================================================
  "free-pollinations/liquid/lfm-3-1.7b:free": {
    maxTokens: 8192,
    source: "modelgrep API max_output (liquid/lfm-3-1.7b:free) [158]",
  },
  "free-pollinations/recursive/flint-v1.1:free": {
    maxTokens: 235929,
    source: "modelgrep API max_output (recursive/flint-v1.1:free) [158]",
  },
  "free-pollinations/scaledown/toolcall:free": {
    maxTokens: 900000,
    source: "modelgrep API max_output (scaledown/toolcall:free) [158]",
  },
  "free-pollinations/z-ai/glm-5.3:free": {
    maxTokens: 943718,
    source: "modelgrep API max_output (z-ai/glm-5.3:free) [158]",
  },

  // ==================================================================
  // Pollinations — openai/gpt-* and other models where modelgrep has no entry.
  // Pollinations API returns null for max_completion_tokens; no live source
  // could be found. These are conservative estimates, NOT verified values.
  // If you observe truncation, increase the value and verify against the
  // model's actual provider documentation.
  // ==================================================================
  "free-pollinations/openai/gpt-5.4-nano": {
    maxTokens: 8192,
    source: "max-tokens-overrides (estimate; Pollinations API returns null, no live source)",
  },
  "free-pollinations/openai/gpt-6.3-astra": {
    maxTokens: 8192,
    source: "max-tokens-overrides (estimate; Pollinations API returns null, no live source)",
  },
  "free-pollinations/openai/gpt-6.2-astra": {
    maxTokens: 8192,
    source: "max-tokens-overrides (estimate; Pollinations API returns null, no live source)",
  },
  "free-pollinations/openai/gpt-6.2-sol": {
    maxTokens: 8192,
    source: "max-tokens-overrides (estimate; Pollinations API returns null, no live source)",
  },
  "free-pollinations/openai/gpt-6.1-terra": {
    maxTokens: 8192,
    source: "max-tokens-overrides (estimate; Pollinations API returns null, no live source)",
  },
  "free-pollinations/tencent/hy4-flash": {
    maxTokens: 8192,
    source: "max-tokens-overrides (estimate; Pollinations API returns null, no live source)",
  },
  "free-pollinations/moonshotai/kimi-k3.1-pro": {
    maxTokens: 8192,
    source: "max-tokens-overrides (estimate; Pollinations API returns null, no live source)",
  },

  // ==================================================================
  // OpenRouter — GET /v1/models does NOT include max_completion_tokens [00].
  // The field lives under top_provider.max_completion_tokens, which the
  // openai-list adapter now reads as a fallback. All OpenRouter :free models
  // covered by top_provider get the live value; entries below are only for
  // models where top_provider is also absent.
  // ==================================================================
  "free-openrouter/prime-intellect/intellect-4:free": {
    maxTokens: 131072,
    source: "OpenRouter API top_provider.max_completion_tokens (prime-intellect/intellect-4:free)",
  },

  // ==================================================================
  // Groq — docs HTML table reports max completion tokens [03][136].
  // Free set currently empty (drift). Entries below are from Groq docs and
  // should be uncommented if free models return.
  // ==================================================================
  // "free-groq/llama-3.1-8b-instant": {
  //   maxTokens: 131072,
  //   source: "Groq docs table (console.groq.com/docs/models)",
  // },
  // "free-groq/llama-3.3-70b-versatile": {
  //   maxTokens: 32768,
  //   source: "Groq docs table (console.groq.com/docs/models)",
  // },
  // "free-groq/openai/gpt-oss-120b": {
  //   maxTokens: 65536,
  //   source: "Groq docs table (console.groq.com/docs/models)",
  // },
  // "free-groq/openai/gpt-oss-20b": {
  //   maxTokens: 65536,
  //   source: "Groq docs table (console.groq.com/docs/models)",
  // },

  // ==================================================================
  // Gemini — docs report output_token_limit [04]. JS-rendered pages may fail
  // to load, in which case maxTokens is missing. Entries below are from
  // Gemini docs and should be uncommented if free models are affected.
  // ==================================================================
  // "free-gemini/gemini-2.5-flash": {
  //   maxTokens: 8192,
  //   source: "Gemini docs output_token_limit",
  // },
  // "free-gemini/gemini-2.5-flash-lite": {
  //   maxTokens: 8192,
  //   source: "Gemini docs output_token_limit",
  // },

  // ==================================================================
  // OrcaRouter — free models often report no max_completion_tokens [05].
  // Catalog works without key; inference requires ORCAROUTER_API_KEY.
  // Entries below are unverified estimates; confirm before uncommenting.
  // ==================================================================
  // "free-orcarouter/orcarouter/pod": {
  //   maxTokens: 8192,
  //   source: "max-tokens-overrides (estimate; OrcaRouter API silent)",
  // },
  // "free-orcarouter/orcarouter/free": {
  //   maxTokens: 8192,
  //   source: "max-tokens-overrides (estimate; OrcaRouter API silent)",
  // },
  // "free-orcarouter/deepseek/deepseek-v4.1-flash-1214-free": {
  //   maxTokens: 943718,
  //   source: "OpenRouter top_provider.max_completion_tokens (deepseek-v4.1-flash-1214)",
  // },

  // ==================================================================
  // OpenCode — models-dev v2 limit.output may be undefined [07].
  // Entries below are unverified estimates; confirm before uncommenting.
  // ==================================================================
  // "free-opencode/big-pickle": {
  //   maxTokens: 8192,
  //   source: "max-tokens-overrides (estimate; OpenCode API silent)",
  // },

  // ==================================================================
  // Infron — openai-list adapter, max_completion_tokens may be missing [08].
  // Entries below are unverified estimates; confirm before uncommenting.
  // ==================================================================
  // "free-infron/...": {
  //   maxTokens: 8192,
  //   source: "max-tokens-overrides (estimate; Infron API silent)",
  // },

  // ==================================================================
  // Agnes — HTML docs, JS-rendered pages may fail [10].
  // Entries below are unverified estimates; confirm before uncommenting.
  // ==================================================================
  // "free-agnes/agnes-30-flash": {
  //   maxTokens: 8192,
  //   source: "max-tokens-overrides (estimate; Agnes docs JS-rendered)",
  // },
};
