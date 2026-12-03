import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import { PiRuntimeFactory } from "@/Infrastructure/Ai/Pi/Models/PiRuntimeFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const AT = "2026-01-01T00:00:00.000Z";

describe("Pi provider model settings persistence", () => {
  it("round-trips a custom model's reasoning capability through SQLite", async () => {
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

    await persistence.providers.upsertModel({
      id: "profile-local:llama3.1",
      profileId: "profile-local",
      modelId: "llama3.1",
      isDefault: true,
      createdAt: AT,
      source: "manual",
      discoveryStatus: "current",
      contextWindow: 128000,
      capabilities: {
        supportsToolCalling: "yes",
        supportsImageInput: "unknown",
        contextWindowTokens: 128000,
        maxOutputTokens: 8192,
        notes: [],
      },
      capabilitySource: "user",
      reasoning: PiReasoningConfigFactory.none(),
    });

    const runtime = PiRuntimeFactory.create({ repository: persistence.providers, credentialPort: bridge });

    await runtime.providerRegistry.updateModelSettings("profile-local", "llama3.1", {
      contextWindow: 4096,
      maxOutputTokens: 2048,
      reasoning: PiReasoningConfigFactory.budget("thinking_budget_tokens"),
    });

    const [stored] = await persistence.providers.listModels("profile-local");
    expect(stored?.reasoning).toMatchObject({ mode: "budget", budgetField: "thinking_budget_tokens", source: "user" });

    const providers = await runtime.providerRegistry.listProviders();

    expect(providers[0]?.models[0]).toMatchObject({
      reasoning: true,
      contextWindow: 4096,
      maxTokens: 2048,
      reasoningConfig: { mode: "budget", budgetField: "thinking_budget_tokens", source: "user" },
    });

    expect(providers[0]?.models[0]?.thinkingLevels).toContain("minimal");

    await persistence.close();
  });

  it("keeps a local model's reasoning when it becomes the default or is added again by hand", async () => {
    const bridge = new MockNativeBridge();
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.providers.upsertProfile({ id: "profile-llama", name: "llama.cpp", providerType: "local", baseUrl: "http://127.0.0.1:8080/v1", isDefault: true, createdAt: AT, updatedAt: AT });

    for (const modelId of ["qwen3", "gemma3"]) {
      await persistence.providers.upsertModel({
        id: `profile-llama:${modelId}`,
        profileId: "profile-llama",
        modelId,
        displayName: `${modelId} (local)`,
        isDefault: modelId === "gemma3",
        createdAt: AT,
        source: "discovered",
        discoveryStatus: "current",
        reasoning: PiReasoningConfigFactory.detected(PiReasoningConfigFactory.budget("thinking_budget_tokens")),
        discoveredAt: AT,
        lastSeenAt: AT,
      });
    }

    const runtime = PiRuntimeFactory.create({ repository: persistence.providers, credentialPort: bridge });
    const qwen3 = async () => (await persistence.providers.listModels("profile-llama")).find((row) => row.modelId === "qwen3");

    await runtime.providerRegistry.setDefaultModel("profile-llama", "qwen3");

    expect(await qwen3()).toMatchObject({
      isDefault: true,
      displayName: "qwen3 (local)",
      discoveredAt: AT,
      reasoning: { mode: "budget", budgetField: "thinking_budget_tokens", source: "detected" },
    });

    await runtime.providerRegistry.addManualModel("profile-llama", "qwen3");
    expect(await qwen3()).toMatchObject({ isDefault: true, source: "manual", reasoning: { mode: "budget", budgetField: "thinking_budget_tokens" } });

    await persistence.close();
  });
});
