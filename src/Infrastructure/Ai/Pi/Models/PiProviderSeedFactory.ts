import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ProviderCapabilityValue } from "@/Application/Ports/Types/ProviderCapabilityValue";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";

import type { PiProviderSeed } from "../Interfaces/PiProviderSeed";

export class PiProviderSeedFactory
{
  static fromRecord(record: ProviderModelRecord): PiProviderSeed
  {
    return {
      modelId: record.modelId,
      name: record.displayName,
      contextWindow: record.contextWindow ?? record.capabilities.contextWindowTokens,
      maxOutputTokens: record.capabilities.maxOutputTokens,
      reasoning: record.reasoning,
      imageInput: PiProviderSeedFactory.imageInput(record.capabilities.supportsImageInput),
    };
  }

  static unknown(modelId: string): PiProviderSeed
  {
    return {
      modelId,
      name: null,
      contextWindow: null,
      maxOutputTokens: null,
      reasoning: PiReasoningConfigFactory.none(),
      imageInput: null,
    };
  }

  private static imageInput(value: ProviderCapabilityValue): boolean | null
  {
    if (value === "yes" || value === true) {
      return true;
    }

    if (value === "no" || value === false) {
      return false;
    }

    return null;
  }
}
