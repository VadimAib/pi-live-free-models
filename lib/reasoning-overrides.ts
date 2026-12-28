import type { ReasoningInfo } from "./types.ts";

/**
 * Статический список моделей, у которых мы точно знаем уровень мышления,
 * но провайдер не сообщает его в API.
 *
 * Ключ: "providerId/modelId" (например: free-kilo/nvidia/nemotron-3.5-super-vl:free)
 * Поддерживается разработчиками расширения вручную.
 */
export const REASONING_OVERRIDES: Record<string, ReasoningInfo> = {
  // NVIDIA Nemotron 3.5 Super VL — Model Card подтверждает:
  // "Reasoning Mode: Configurable through the chat template (enable_thinking=True/False)".
  // Kilo API не шлёт reasoning_effort, только "reasoning" в supported_parameters.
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

  // Cline nemotron-3.5-super-vl — тот же модель, но Cline API не возвращает
  // никаких полей мышления (только id, name, description, tags).
  "free-cline/cline-free/nemotron-3.5-super-vl": {
    level: "medium",
    maxTokens: undefined,
    source: "reasoning-overrides (manual)",
  },
};
