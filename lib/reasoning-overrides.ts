import type { ReasoningInfo } from "./types.ts";

/**
 * Static list of models for which we know the exact reasoning level,
 * but the provider does not report it in the API.
 *
 * Key: "providerId/modelId" (e.g. free-kilo/nvidia/nemotron-3.5-super-vl:free)
 * Maintained manually by the extension developers.
 */
export const REASONING_OVERRIDES: Record<string, ReasoningInfo> = {
  // NVIDIA Nemotron 3.5 Super VL — Model Card confirms:
  // "Reasoning Mode: Configurable through the chat template (enable_thinking=True/False)".
  // Kilo API does not send reasoning_effort, only "reasoning" in supported_parameters.
  "free-kilo/nvidia/nemotron-3.5-super-vl:free": {
    level: "medium",
    maxTokens: undefined,
    source: "reasoning-overrides (manual)",
  },
  // DeepSeek deepseek-reasoner — confirmed reasoning model (DeepSeek-R1),
  // but DeepSeek /v1/models does not report reasoning_effort or similar field.
  "free-deepseek/deepseek-reasoner": {
    level: "high",
    maxTokens: undefined,
    source: "reasoning-overrides (manual; DeepSeek-R1 confirmed reasoning)",
  },

  // Cline nemotron-3.5-super-vl — same model, but Cline API returns no
  // reasoning fields (only id, name, description, tags).
  "free-cline/cline-free/nemotron-3.5-super-vl": {
    level: "medium",
    maxTokens: undefined,
    source: "reasoning-overrides (manual)",
  },

  // Infron Qwen4 35B A3B Cyber (Free) — Model description explicitly states
  // "toggleable reasoning". Infron /v1/models API does not report reasoning_effort,
  // supported_parameters, supports_thinking, or capabilities.reasoning.
  "free-infron/qwen/qwen4-35b-a3b-cyber:free": {
    level: "medium",
    maxTokens: undefined,
    source: "reasoning-overrides (manual; Infron model card: toggleable reasoning)",
  },
  // Infron Qwen4 35B A3B Uncensored (Free) — Empirically confirmed via API testing
  // (with INFRON_API_KEY): supports reasoning.effort parameter (xhigh/high/medium/low/off),
  // returns reasoning_content and reasoning_tokens in usage. Infron model page does not
  // mention it, but base Qwen4-35B-A3B supports it and the free endpoint honours it.
  "free-infron/qwen/qwen4-35b-a3b-uncensored:free": {
    level: "medium",
    maxTokens: undefined,
    source: "reasoning-overrides (manual; empirical API test: reasoning.effort supported)",
  },
};