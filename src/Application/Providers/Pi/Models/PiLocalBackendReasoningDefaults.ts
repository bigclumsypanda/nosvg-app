import type { PiLocalBackend } from "../Types/PiLocalBackend";
import type { ProviderModelReasoning } from "../Types/ProviderModelReasoning";
import { PiReasoningConfigFactory } from "./PiReasoningConfigFactory";

export class PiLocalBackendReasoningDefaults
{
  static forBackend(backend: PiLocalBackend | null): ProviderModelReasoning | null
  {
    switch (backend) {
      case "llama.cpp":
        return PiReasoningConfigFactory.detected(PiReasoningConfigFactory.budget("thinking_budget_tokens"));

      case "vllm":
        return PiReasoningConfigFactory.detected(PiReasoningConfigFactory.budget("thinking_token_budget"));

      case "sglang":
        return PiReasoningConfigFactory.detected(PiReasoningConfigFactory.budget("thinking_budget"));

      case "openrouter":
        return PiReasoningConfigFactory.detected(PiReasoningConfigFactory.effort());

      default:
        return null;
    }
  }
}
