import { describe, expect, it } from "vitest";

import { CapabilityLayerResolver } from "@/Application/Providers/Capabilities/CapabilityLayerResolver";
import { CapabilityProfileNormalizer } from "@/Application/Providers/Capabilities/CapabilityProfileNormalizer";
import { CapabilityValueNormalizer } from "@/Application/Providers/Capabilities/CapabilityValueNormalizer";

describe("capability profile layers", () => {
  it("normalizes legacy booleans and missing values to the tri-state contract", () => {
    expect(CapabilityValueNormalizer.state(true)).toBe("yes");
    expect(CapabilityValueNormalizer.state(false)).toBe("no");
    expect(CapabilityValueNormalizer.state(undefined)).toBe("unknown");

    expect(CapabilityProfileNormalizer.normalize({
      profile: {
        supportsToolCalling: true,
        supportsImageInput: undefined,
        contextWindowTokens: -1,
        maxOutputTokens: 4_096,
      },
    })).toMatchObject({
      supportsToolCalling: "yes",
      supportsImageInput: "unknown",
      contextWindowTokens: null,
      maxOutputTokens: 4_096,
      provenance: {
        supportsToolCalling: "unknown",
        supportsImageInput: "unknown",
        contextWindowTokens: "unknown",
        maxOutputTokens: "unknown",
        notes: "unknown",
      },
    });
  });

  it("keeps automatic metadata when an override wins, then restores it on reset", () => {
    const automatic = CapabilityProfileNormalizer.normalize({
      profile: {
        supportsToolCalling: "yes",
        supportsImageInput: "unknown",
        contextWindowTokens: 128_000,
        maxOutputTokens: 8_192,
        provenance: {
          supportsToolCalling: "provider",
          supportsImageInput: "unknown",
          contextWindowTokens: "provider",
          maxOutputTokens: "provider",
          notes: "unknown",
        },
      },
    });

    const overridden = CapabilityLayerResolver.resolve({
      automatic,
      overrides: { supportsToolCalling: "no", contextWindowTokens: 16_000 },
    });

    expect(overridden.effective).toMatchObject({
      supportsToolCalling: "no",
      contextWindowTokens: 16_000,
      provenance: {
        supportsToolCalling: "override",
        contextWindowTokens: "override",
      },
    });

    expect(overridden.automatic).toMatchObject({
      supportsToolCalling: "yes",
      contextWindowTokens: 128_000,
    });

    const reset = CapabilityLayerResolver.resolve({ automatic, overrides: {} });

    expect(reset.effective).toMatchObject({
      supportsToolCalling: "yes",
      contextWindowTokens: 128_000,
      provenance: {
        supportsToolCalling: "provider",
        contextWindowTokens: "provider",
      },
    });
  });
});
