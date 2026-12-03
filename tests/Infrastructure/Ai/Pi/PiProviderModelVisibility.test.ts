import { describe, expect, it } from "vitest";

import { PiChatModelLister } from "@/Application/Chat/Models/PiChatModelLister";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import { PiRuntimeFactory } from "@/Infrastructure/Ai/Pi/Models/PiRuntimeFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const AT = "2026-01-01T00:00:00.000Z";

async function seededPersistence()
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();

  await persistence.providers.upsertProfile({
    id: "profile-local",
    name: "llama.cpp",
    providerType: "local",
    baseUrl: "http://127.0.0.1:8000/v1",
    isDefault: true,
    createdAt: AT,
    updatedAt: AT,
  });

  for (const modelId of ["llama3.1", "qwen3"]) {
    await persistence.providers.upsertModel({
      id: `profile-local:${modelId}`,
      profileId: "profile-local",
      modelId,
      isDefault: modelId === "llama3.1",
      createdAt: AT,
      source: "manual",
      discoveryStatus: "current",
      contextWindow: 32000,
      capabilities: { supportsToolCalling: "yes", supportsImageInput: "unknown", contextWindowTokens: 32000, maxOutputTokens: 4096, notes: [] },
      capabilitySource: "user",
      reasoning: PiReasoningConfigFactory.none(),
    });
  }

  return { bridge, persistence };
}

describe("Pi provider model visibility", () => {
  it("keeps a new provider's models out of chat until the user switches them on", async () => {
    const { bridge, persistence } = await seededPersistence();
    const runtime = PiRuntimeFactory.create({ repository: persistence.providers, credentialPort: bridge, modelVisibilityStorage: persistence.preferences });

    const [provider] = await runtime.providerRegistry.listProviders();
    expect(provider?.models.every((model) => !model.enabled)).toBe(true);
    expect(await PiChatModelLister.list(runtime.providerRegistry)).toEqual([]);

    await persistence.close();
  });

  it("shows a switched-on model in chat and remembers it across runtimes", async () => {
    const { bridge, persistence } = await seededPersistence();
    const runtime = PiRuntimeFactory.create({ repository: persistence.providers, credentialPort: bridge, modelVisibilityStorage: persistence.preferences });
    let notified = 0;

    const unsubscribe = runtime.providerRegistry.subscribe(() => {
      notified += 1;
    });

    await runtime.providerRegistry.setModelsEnabled("profile-local", ["llama3.1"], true);
    unsubscribe();

    const [provider] = await runtime.providerRegistry.listProviders();
    expect(provider?.models.map((model) => [model.id, model.enabled])).toEqual(expect.arrayContaining([["llama3.1", true], ["qwen3", false]]));
    expect((await PiChatModelLister.list(runtime.providerRegistry)).map((model) => model.modelId)).toEqual(["llama3.1"]);
    expect(notified).toBe(1);

    const restarted = PiRuntimeFactory.create({ repository: persistence.providers, credentialPort: bridge, modelVisibilityStorage: persistence.preferences });
    expect((await PiChatModelLister.list(restarted.providerRegistry)).map((model) => model.modelId)).toEqual(["llama3.1"]);

    await persistence.close();
  });

  it("drops the enabled list when the provider is removed", async () => {
    const { bridge, persistence } = await seededPersistence();
    const runtime = PiRuntimeFactory.create({ repository: persistence.providers, credentialPort: bridge, modelVisibilityStorage: persistence.preferences });

    await runtime.providerRegistry.setModelsEnabled("profile-local", ["qwen3"], true);
    await runtime.providerRegistry.removeProvider("profile-local");

    expect(await persistence.preferences.get("providers.enabledModels")).toBe("{}");

    await persistence.close();
  });
});
