import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";

import type { NormalizeCapabilityProfileInput } from "../Interfaces/NormalizeCapabilityProfileInput";
import { CapabilityValueNormalizer } from "./CapabilityValueNormalizer";

export class CapabilityProfileNormalizer
{
  static normalize(input: NormalizeCapabilityProfileInput = {}): ProviderCapabilityProfile
  {
    const profile = input.profile ?? {};
    const defaultProvenance = input.defaultProvenance ?? "unknown";
    const provenance = profile.provenance;

    return {
      supportsToolCalling: CapabilityValueNormalizer.state(profile.supportsToolCalling),
      supportsImageInput: CapabilityValueNormalizer.state(profile.supportsImageInput),
      contextWindowTokens: CapabilityValueNormalizer.limit(profile.contextWindowTokens),
      maxOutputTokens: CapabilityValueNormalizer.limit(profile.maxOutputTokens),
      notes: CapabilityValueNormalizer.notes(profile.notes),
      provenance: {
        supportsToolCalling: provenance?.supportsToolCalling ?? defaultProvenance,
        supportsImageInput: provenance?.supportsImageInput ?? defaultProvenance,
        contextWindowTokens: provenance?.contextWindowTokens ?? defaultProvenance,
        maxOutputTokens: provenance?.maxOutputTokens ?? defaultProvenance,
        notes: provenance?.notes ?? defaultProvenance,
      },
      lastVerifiedAt: profile.lastVerifiedAt ?? null,
    };
  }
}
