import { describe, expect, it } from "vitest";

import { PiChatModelLister } from "@/Application/Chat/Models/PiChatModelLister";

import { piProviderSummary } from "@test/Fakes/FakePiAppRuntime";
import { FakePiProviderRegistry } from "@test/Fakes/FakePiProviderRegistry";

describe("PiChatModelLister", () => {
  it("offers only models that are enabled in provider settings", async () => {
    const summary = piProviderSummary({ modelId: "visible" });
    const hidden = { ...summary.models[0]!, id: "hidden", name: "hidden", isDefault: false, enabled: false };
    const registry = new FakePiProviderRegistry([{ ...summary, models: [...summary.models, hidden] }]);

    const models = await PiChatModelLister.list(registry);

    expect(models.map((model) => model.modelId)).toEqual(["visible"]);
  });
});
