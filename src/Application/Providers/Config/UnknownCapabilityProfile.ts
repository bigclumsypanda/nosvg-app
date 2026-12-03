import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";
import type { ProviderCapabilityProvenanceMap } from "@/Application/Ports/Interfaces/ProviderCapabilityProvenanceMap";

export const UNKNOWN_PROVENANCE: ProviderCapabilityProvenanceMap = {
  supportsToolCalling: "unknown",
  supportsImageInput: "unknown",
  contextWindowTokens: "unknown",
  maxOutputTokens: "unknown",
  notes: "unknown",
};

export const UNKNOWN_CAPABILITY_PROFILE: ProviderCapabilityProfile = {
  supportsToolCalling: "unknown",
  supportsImageInput: "unknown",
  contextWindowTokens: null,
  maxOutputTokens: null,
  notes: [],
  provenance: UNKNOWN_PROVENANCE,
  lastVerifiedAt: null,
};
