import { describe, expect, it } from "vitest";

import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import { PI_REASONING_DEFAULT_BUDGETS } from "@/Application/Providers/Pi/Config/PiReasoningDefaults";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import { PiRuntimeFactory } from "@/Infrastructure/Ai/Pi/Models/PiRuntimeFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const AT = "2026-01-01T00:00:00.000Z";

const LOCAL_PROFILE: ProviderProfileRecord = {
  id: "profile-local",
  name: "llama.cpp",
  providerType: "local",
  baseUrl: "http://127.0.0.1:8000/v1",
  isDefault: true,
  createdAt: AT,
  updatedAt: AT,
};

const STORED_MODEL: ProviderModelRecord = {
  id: "profile-local:llama3.1",
  profileId: "profile-local",
  modelId: "llama3.1",
  rawId: "llama3.1",
  displayName: "llama3.1",
  contextWindow: 128000,
  isDefault: true,
  createdAt: AT,
  source: "discovered",
  discoveryStatus: "current",
  owner: null,
  metadata: {},
  capabilities: {
    supportsToolCalling: "yes",
    supportsImageInput: "unknown",
    contextWindowTokens: 128000,
    maxOutputTokens: 8192,
    notes: [],
  },
  capabilitySource: "provider",
  reasoning: PiReasoningConfigFactory.none(),
  discoveredAt: AT,
  lastSeenAt: AT,
};

function fakeRepository(profiles: readonly ProviderProfileRecord[], models: ProviderModelRecord[]): ProviderRepository
{
  return {
    getProfile: (id: string) => Promise.resolve(profiles.find((profile) => profile.id === id) ?? null),
    listProfiles: () => Promise.resolve(profiles),
    listModels: (profileId: string) => Promise.resolve(models.filter((model) => model.profileId === profileId)),
    upsertModel: (input: { readonly id: string }) => {
      const index = models.findIndex((model) => model.id === input.id);
      const next = { ...models[index], ...input } as ProviderModelRecord;

      if (index >= 0) {
        models[index] = next;
      } else {
        models.push(next);
      }

      return Promise.resolve();
    },
  } as unknown as ProviderRepository;
}

describe("Pi provider model settings", () => {
  it("persists custom model limits and reasoning and reflects them in the provider summary", async () => {
    const models: ProviderModelRecord[] = [{ ...STORED_MODEL, capabilities: { ...STORED_MODEL.capabilities } }];

    const runtime = PiRuntimeFactory.create({
      repository: fakeRepository([LOCAL_PROFILE], models),
      credentialPort: new MockNativeBridge(),
    });

    const summary = await runtime.providerRegistry.updateModelSettings("profile-local", "llama3.1", {
      contextWindow: 4096,
      maxOutputTokens: 1024,
      reasoning: PiReasoningConfigFactory.budget("thinking_budget_tokens"),
    });

    const [model] = summary.models;
    expect(model).toMatchObject({ contextWindow: 4096, maxTokens: 1024, reasoning: true });
    expect(model?.thinkingLevels).toContain("minimal");
    expect(model?.reasoningConfig).toMatchObject({ mode: "budget", budgetField: "thinking_budget_tokens" });
    expect(models[0]?.reasoning).toMatchObject({ mode: "budget", budgetField: "thinking_budget_tokens" });
    expect(models[0]?.capabilities.maxOutputTokens).toBe(1024);
    await expect(runtime.modelRuntime.thinkingBudgets("profile-local", "llama3.1")).resolves.toEqual(PI_REASONING_DEFAULT_BUDGETS);
  });

  it("rejects model settings for a hosted provider", async () => {
    const hosted: ProviderProfileRecord = { ...LOCAL_PROFILE, id: "profile-openai", providerType: "openai" };

    const runtime = PiRuntimeFactory.create({
      repository: fakeRepository([hosted], [{ ...STORED_MODEL, profileId: "profile-openai" }]),
      credentialPort: new MockNativeBridge(),
    });

    await expect(runtime.providerRegistry.updateModelSettings("profile-openai", "llama3.1", {
      contextWindow: 4096,
      maxOutputTokens: null,
      reasoning: PiReasoningConfigFactory.none(),
    })).rejects.toThrow("custom or local");
  });
});
