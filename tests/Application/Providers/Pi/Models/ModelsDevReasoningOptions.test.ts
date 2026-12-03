import { describe, expect, it } from "vitest";

import { ModelsDevReasoningOptions } from "@/Application/Providers/Pi/Models/ModelsDevReasoningOptions";

describe("ModelsDevReasoningOptions", () => {
  it("takes a model's own effort list, with off only where thinking can stop", () => {
    expect(ModelsDevReasoningOptions.levels([{ type: "effort", values: ["low", "high", "max"] }])).toEqual(["low", "high", "max"]);
    expect(ModelsDevReasoningOptions.levels([{ type: "toggle" }, { type: "effort", values: ["low", "high", "max"] }])).toEqual(["off", "low", "high", "max"]);
    expect(ModelsDevReasoningOptions.levels([{ type: "effort", values: ["xhigh", "none", "medium", "turbo"] }])).toEqual(["off", "medium", "xhigh"]);
  });

  it("names no levels when the catalog lists no efforts, so the defaults stay", () => {
    expect(ModelsDevReasoningOptions.levels([{ type: "toggle" }])).toBeNull();
    expect(ModelsDevReasoningOptions.levels([{ type: "budget_tokens", min: 1024 }])).toBeNull();
    expect(ModelsDevReasoningOptions.levels([])).toBeNull();
    expect(ModelsDevReasoningOptions.levels([{ type: "effort", values: ["none"] }])).toBeNull();
    expect(ModelsDevReasoningOptions.levels("effort")).toBeNull();
    expect(ModelsDevReasoningOptions.levels(undefined)).toBeNull();
  });
});
