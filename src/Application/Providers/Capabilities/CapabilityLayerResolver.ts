import type { ProviderCapabilityLayers } from "@/Application/Ports/Interfaces/ProviderCapabilityLayers";
import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";
import type { ProviderCapabilityProvenanceMap } from "@/Application/Ports/Interfaces/ProviderCapabilityProvenanceMap";

import { UNKNOWN_PROVENANCE } from "../Config/UnknownCapabilityProfile";
import type { ResolveCapabilityLayersInput } from "../Interfaces/ResolveCapabilityLayersInput";
import { CapabilityOverridesNormalizer } from "./CapabilityOverridesNormalizer";
import { CapabilityProfileNormalizer } from "./CapabilityProfileNormalizer";
import { CapabilityValueNormalizer } from "./CapabilityValueNormalizer";

export class CapabilityLayerResolver
{
  static resolve(input: ResolveCapabilityLayersInput = {}): ProviderCapabilityLayers
  {
    const automatic = CapabilityProfileNormalizer.normalize({
      profile: input.automatic,
      defaultProvenance: "unknown",
    });

    const overrides = CapabilityOverridesNormalizer.normalize(input.overrides);
    const automaticProvenance = automatic.provenance ?? UNKNOWN_PROVENANCE;

    const effectiveProvenance: ProviderCapabilityProvenanceMap = {
      supportsToolCalling: overrides.supportsToolCalling === undefined ? automaticProvenance.supportsToolCalling : "override",
      supportsImageInput: overrides.supportsImageInput === undefined ? automaticProvenance.supportsImageInput : "override",
      contextWindowTokens: overrides.contextWindowTokens === undefined ? automaticProvenance.contextWindowTokens : "override",
      maxOutputTokens: overrides.maxOutputTokens === undefined ? automaticProvenance.maxOutputTokens : "override",
      notes: overrides.notes === undefined ? automaticProvenance.notes : "override",
    };

    const effective: ProviderCapabilityProfile = {
      supportsToolCalling: overrides.supportsToolCalling === undefined ? automatic.supportsToolCalling : CapabilityValueNormalizer.state(overrides.supportsToolCalling),
      supportsImageInput: overrides.supportsImageInput === undefined ? automatic.supportsImageInput : CapabilityValueNormalizer.state(overrides.supportsImageInput),
      contextWindowTokens: overrides.contextWindowTokens === undefined ? automatic.contextWindowTokens : CapabilityValueNormalizer.limit(overrides.contextWindowTokens),
      maxOutputTokens: overrides.maxOutputTokens === undefined ? automatic.maxOutputTokens : CapabilityValueNormalizer.limit(overrides.maxOutputTokens),
      notes: overrides.notes === undefined ? automatic.notes : CapabilityValueNormalizer.notes(overrides.notes),
      provenance: effectiveProvenance,
      lastVerifiedAt: automatic.lastVerifiedAt ?? null,
    };

    return { automatic, overrides, effective };
  }
}
