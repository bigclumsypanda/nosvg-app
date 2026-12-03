import { describe, expect, it } from "vitest";

import { CapabilityPolicy } from "@/Application/Agents/Models/CapabilityPolicy";
import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";

function modelWithImageInput(supportsImageInput: ProviderCapabilityProfile["supportsImageInput"]): { readonly capabilities: ProviderCapabilityProfile }
{
  return { capabilities: { supportsToolCalling: "unknown", supportsImageInput, contextWindowTokens: null, maxOutputTokens: null, notes: [] } };
}

describe("CapabilityPolicy", () => {
  it("lets images through unless the model explicitly cannot take them", () => {
    expect(CapabilityPolicy.evaluateImageInput(modelWithImageInput("unknown")).allowed).toBe(true);
    expect(CapabilityPolicy.evaluateImageInput(modelWithImageInput("yes")).allowed).toBe(true);
    expect(CapabilityPolicy.evaluateImageInput(modelWithImageInput("no"))).toMatchObject({ allowed: false, reason: "image-input-not-supported" });
  });
});
