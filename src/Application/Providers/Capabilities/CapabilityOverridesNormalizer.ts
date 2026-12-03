import type { ProviderCapabilityOverrides } from "@/Application/Ports/Interfaces/ProviderCapabilityOverrides";

import { CapabilityValueNormalizer } from "./CapabilityValueNormalizer";

export class CapabilityOverridesNormalizer
{
  static normalize(overrides: ProviderCapabilityOverrides | undefined): ProviderCapabilityOverrides
  {
    if (overrides === undefined) {
      return {};
    }

    return {
      ...(overrides.supportsToolCalling === undefined ? {} : { supportsToolCalling: CapabilityValueNormalizer.state(overrides.supportsToolCalling) }),
      ...(overrides.supportsImageInput === undefined ? {} : { supportsImageInput: CapabilityValueNormalizer.state(overrides.supportsImageInput) }),
      ...(overrides.contextWindowTokens === undefined ? {} : { contextWindowTokens: CapabilityValueNormalizer.limit(overrides.contextWindowTokens) }),
      ...(overrides.maxOutputTokens === undefined ? {} : { maxOutputTokens: CapabilityValueNormalizer.limit(overrides.maxOutputTokens) }),
      ...(overrides.notes === undefined ? {} : { notes: CapabilityValueNormalizer.notes(overrides.notes) }),
    };
  }
}
