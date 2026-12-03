import { afterEach, describe, expect, it, type Mock, vi } from "vitest";

import type { ProviderModelCacheStateInput } from "@/Application/Persistence/Interfaces/ProviderModelCacheStateInput";
import type { ProviderModelInput } from "@/Application/Persistence/Interfaces/ProviderModelInput";
import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import type { ModelCatalogPort } from "@/Application/Ports/Interfaces/ModelCatalogPort";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import { PiRuntimeFactory } from "@/Infrastructure/Ai/Pi/Models/PiRuntimeFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const AT = "2026-01-01T00:00:00.000Z";

const LOCAL_PROFILE: ProviderProfileRecord = {
  id: "profile-local",
  name: "Local Ollama",
  providerType: "local",
  baseUrl: "http://127.0.0.1:11434/v1",
  isDefault: true,
  createdAt: AT,
  updatedAt: AT,
};

const COMPATIBLE_PROFILE: ProviderProfileRecord = {
  id: "profile-compatible",
  name: "Opencode",
  providerType: "openai-compatible",
  baseUrl: "https://opencode.ai/zen/go/v1/",
  isDefault: false,
  createdAt: AT,
  updatedAt: AT,
};

const ANTHROPIC_PROFILE: ProviderProfileRecord = {
  id: "profile-anthropic",
  name: "Claude",
  providerType: "anthropic",
  baseUrl: "https://api.anthropic.com",
  isDefault: true,
  createdAt: AT,
  updatedAt: AT,
};

function jsonResponse(body: unknown, status = 200): Response
{
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function modelRecord(input: ProviderModelInput): ProviderModelRecord
{
  return {
    id: input.id,
    profileId: input.profileId,
    modelId: input.modelId,
    rawId: input.rawId ?? input.modelId,
    displayName: input.displayName ?? null,
    contextWindow: input.contextWindow ?? null,
    isDefault: input.isDefault ?? false,
    createdAt: input.createdAt ?? AT,
    source: input.source ?? "discovered",
    discoveryStatus: input.discoveryStatus ?? "current",
    owner: input.owner ?? null,
    metadata: input.metadata ?? {},
    capabilities: input.capabilities ?? {
      supportsToolCalling: "unknown",
      supportsImageInput: "unknown",
      contextWindowTokens: null,
      maxOutputTokens: null,
      notes: [],
    },
    capabilitySource: input.capabilitySource ?? "unknown",
    reasoning: input.reasoning ?? PiReasoningConfigFactory.none(),
    discoveredAt: input.discoveredAt ?? null,
    lastSeenAt: input.lastSeenAt ?? null,
  };
}

function fakeRepository(profiles: readonly ProviderProfileRecord[], initialModels: readonly ProviderModelRecord[] = []): {
  readonly repository: ProviderRepository;
  readonly models: ProviderModelRecord[];
}
{
  const models: ProviderModelRecord[] = [...initialModels];

  const repository = {
    getProfile: (id: string) => Promise.resolve(profiles.find((profile) => profile.id === id) ?? null),
    listProfiles: () => Promise.resolve(profiles),
    listModels: (profileId: string) => Promise.resolve(models.filter((model) => model.profileId === profileId)),
    upsertModel: (input: ProviderModelInput) => {
      const next = modelRecord(input);
      const index = models.findIndex((model) => model.id === next.id);

      if (index >= 0) {
        models[index] = next;
      } else {
        models.push(next);
      }

      return Promise.resolve();
    },
    removeModel: (id: string) => {
      const index = models.findIndex((model) => model.id === id);

      if (index >= 0) {
        models.splice(index, 1);
      }

      return Promise.resolve();
    },
  } as unknown as ProviderRepository;

  return { repository, models };
}

describe("Pi provider registry refresh", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("discovers and persists local models so they survive a summary reload", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "llama3.1" }] })));
    const { repository, models } = fakeRepository([LOCAL_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    const result = await runtime.providerRegistry.refresh("profile-local");

    expect(result.errors).toEqual([]);
    expect(result.refreshedProviderIds).toEqual(["profile-local"]);
    expect(models.map((model) => model.modelId)).toContain("llama3.1");
    expect(models.find((model) => model.modelId === "llama3.1")?.source).toBe("discovered");

    const providers = await runtime.providerRegistry.listProviders();
    expect(providers[0]?.models.map((model) => model.id)).toContain("llama3.1");
    expect(providers[0]?.catalogManaged).toBe(false);
  });

  it("sends no Authorization header to a keyless local endpoint", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ data: [{ id: "llama3.1" }] }));
    vi.stubGlobal("fetch", fetchMock);
    const { repository } = fakeRepository([LOCAL_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    await runtime.providerRegistry.refresh("profile-local");

    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({ accept: "application/json" });
  });

  it("reports a discovery failure without persisting models", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ error: "offline" }, 503)));
    const { repository, models } = fakeRepository([LOCAL_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    const result = await runtime.providerRegistry.refresh("profile-local");

    expect(result.refreshedProviderIds).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(models).toEqual([]);
  });

  it("seeds detected llama.cpp reasoning for a model the user has not configured", async () => {
    vi.stubGlobal("fetch", llamaCppFetchMock());
    const { repository, models } = fakeRepository([LOCAL_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    await runtime.providerRegistry.refresh("profile-local");

    expect(models[0]?.reasoning).toMatchObject({
      mode: "budget",
      budgetField: "thinking_budget_tokens",
      source: "detected",
    });

    const providers = await runtime.providerRegistry.listProviders();
    expect(providers[0]?.models[0]?.reasoning).toBe(true);
  });

  it("does not overwrite a user reasoning choice on refresh", async () => {
    vi.stubGlobal("fetch", llamaCppFetchMock());
    const storedReasoning = PiReasoningConfigFactory.user(PiReasoningConfigFactory.none());
    const { repository, models } = fakeRepository([LOCAL_PROFILE], [storedModel(storedReasoning)]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    await runtime.providerRegistry.refresh("profile-local");

    expect(models[0]?.reasoning).toMatchObject({ mode: "none", source: "user" });
  });

  it("detects vLLM from the model owner and persists its limits and budget field", async () => {
    vi.stubGlobal("fetch", vllmFetchMock());
    const { repository, models } = fakeRepository([LOCAL_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    await runtime.providerRegistry.refresh("profile-local");

    expect(models[0]).toMatchObject({
      modelId: "llama3.1",
      contextWindow: 32768,
      reasoning: { mode: "budget", budgetField: "thinking_token_budget", source: "detected" },
    });

    expect(models[0]?.capabilities.maxOutputTokens).toBe(4096);
  });

  it("discovers through the native transport when the webview fetch is CORS-blocked", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new Error("blocked by CORS")));

    const nativeFetch = vi.fn<typeof fetch>().mockImplementation((input) => {
      const url = input instanceof Request ? input.url : input.toString();

      if (url.endsWith("/models")) {
        return Promise.resolve(jsonResponse({ object: "list", data: [{ id: "opencode-model", owned_by: "opencode" }] }));
      }

      return Promise.resolve(jsonResponse({ object: "list" }));
    });

    const providerHttp = { createFetch: () => nativeFetch } as unknown as ProviderHttpPort;
    const { repository, models } = fakeRepository([COMPATIBLE_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge(), providerHttp });

    await runtime.providerRegistry.refresh("profile-compatible");

    expect(models.map((model) => model.modelId)).toContain("opencode-model");
    const providers = await runtime.providerRegistry.listProviders();
    expect(providers[0]?.catalogManaged).toBe(true);
  });

  it("removes discovered models the endpoint no longer lists", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "llama3.1" }] })));
    const departed = modelRecord({ id: "profile-local:gone-model", profileId: "profile-local", modelId: "gone-model" });
    const { repository, models } = fakeRepository([LOCAL_PROFILE], [departed]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    await runtime.providerRegistry.refresh("profile-local");

    expect(models.map((model) => model.modelId)).toEqual(["llama3.1"]);
  });

  it("refreshes a discovered model list once it is stale, not before", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "llama3.1" }] }));
    vi.stubGlobal("fetch", fetchMock);
    const departed = modelRecord({ id: "profile-local:gone-model", profileId: "profile-local", modelId: "gone-model" });
    const { repository, models } = fakeRepository([LOCAL_PROFILE], [departed]);
    const states = new Map<string, ProviderModelCacheStateInput>();

    const cached = Object.assign(repository, {
      getModelCacheState: (id: string) => Promise.resolve({ lastAttemptedAt: null, lastRefreshedAt: null, ...states.get(id) }),
      setModelCacheState: (id: string, input: ProviderModelCacheStateInput) => Promise.resolve(void states.set(id, input)),
    });

    let now = "2026-01-01T00:00:00.000Z";
    const runtime = PiRuntimeFactory.create({ repository: cached, credentialPort: new MockNativeBridge(), now: () => now });

    await expect(runtime.providerRegistry.refreshStale()).resolves.toMatchObject({ refreshedProviderIds: ["profile-local"] });
    expect(models.map((model) => model.modelId)).toEqual(["llama3.1"]);
    expect(states.get("profile-local")).toMatchObject({ status: "success", lastRefreshedAt: now, modelCount: 1 });

    now = "2026-01-01T05:00:00.000Z";

    await expect(runtime.providerRegistry.refreshStale()).resolves.toMatchObject({ refreshedProviderIds: [] });

    now = "2026-01-01T07:00:00.000Z";

    await runtime.providerRegistry.refreshStale();
    expect(fetchMock.mock.calls.filter(([input]) => (input instanceof Request ? input.url : input.toString()).endsWith("/models"))).toHaveLength(2);
  });

  it("removes a model added by hand, keeping it as discovered while the endpoint lists it", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "llama3.1" }, { id: "qwen3" }] })));
    const listed = modelRecord({ id: "profile-local:qwen3", profileId: "profile-local", modelId: "qwen3", source: "manual", isDefault: true });
    const unlisted = modelRecord({ id: "profile-local:my-custom", profileId: "profile-local", modelId: "my-custom", source: "manual" });
    const { repository, models } = fakeRepository([LOCAL_PROFILE], [listed, unlisted]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    await runtime.providerRegistry.refresh("profile-local");
    await runtime.providerRegistry.removeManualModel("profile-local", "qwen3");
    await runtime.providerRegistry.removeManualModel("profile-local", "my-custom");

    expect(models.map((model) => [model.modelId, model.source, model.isDefault]).sort()).toEqual([["llama3.1", "discovered", false], ["qwen3", "discovered", true]]);
    const providers = await runtime.providerRegistry.listProviders();

    expect(providers[0]?.models.map((model) => [model.id, model.manual]).sort()).toEqual([["llama3.1", false], ["qwen3", false]]);
  });

  it("keeps manually added models that the endpoint does not list", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "llama3.1" }] })));
    const manual = modelRecord({ id: "profile-local:my-custom", profileId: "profile-local", modelId: "my-custom", source: "manual" });
    const { repository, models } = fakeRepository([LOCAL_PROFILE], [manual]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    await runtime.providerRegistry.refresh("profile-local");

    expect(models.map((model) => model.modelId)).toContain("my-custom");
  });

  it("persists a provider-reported display name for a model outside the catalog", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({
        object: "list",
        data: [{ id: "fixture-v9-pro", name: "Fixture V9 Pro" }],
      })),
    );

    const { repository, models } = fakeRepository([COMPATIBLE_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    await runtime.providerRegistry.refresh("profile-compatible");

    expect(models.find((model) => model.modelId === "fixture-v9-pro")?.displayName).toBe("Fixture V9 Pro");
    const providers = await runtime.providerRegistry.listProviders();
    expect(providers[0]?.models.find((model) => model.id === "fixture-v9-pro")?.name).toBe("Fixture V9 Pro");
  });

  it("enriches a model outside Pi's catalog from models.dev, levels included", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "fixture-v9-flash" }] })));
    const { repository, models } = fakeRepository([COMPATIBLE_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge(), modelCatalog: modelCatalogPort(MODELS_DEV_BODY) });

    const result = await runtime.providerRegistry.refresh("profile-compatible");

    expect(result.errors).toEqual([]);
    const row = models.find((model) => model.modelId === "fixture-v9-flash");

    expect(row).toMatchObject({
      displayName: "Fixture-V9-Flash",
      contextWindow: 1048576,
      reasoning: { mode: "effort", levels: ["low", "high", "max"], source: "detected" },
    });

    expect(row?.capabilities.maxOutputTokens).toBe(131072);
    expect(row?.capabilities.supportsImageInput).toBe("yes");

    const providers = await runtime.providerRegistry.listProviders();
    const summary = providers[0]?.models.find((model) => model.id === "fixture-v9-flash");
    expect(summary).toMatchObject({ name: "Fixture-V9-Flash", contextWindow: 1048576, maxTokens: 131072, reasoning: true, imageInput: true });
    expect(summary?.thinkingLevels).toEqual(["low", "high", "max"]);
  });

  it("keeps the previous behavior when models.dev is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "fixture-v9-flash" }] })));
    const { repository, models } = fakeRepository([COMPATIBLE_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge(), modelCatalog: modelCatalogPort(null, true) });

    const result = await runtime.providerRegistry.refresh("profile-compatible");

    expect(result.errors).toEqual([]);
    const row = models.find((model) => model.modelId === "fixture-v9-flash");
    expect(row?.displayName).toBeNull();
    expect(row?.contextWindow).toBeNull();
    expect(row?.capabilities.maxOutputTokens).toBeNull();
    expect(row?.reasoning.mode).toBe("none");
  });

  it("skips enrichment entirely when no native catalog transport is configured", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "fixture-v9-flash" }] })));
    const { repository, models } = fakeRepository([COMPATIBLE_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge() });

    const result = await runtime.providerRegistry.refresh("profile-compatible");

    expect(result.errors).toEqual([]);
    const row = models.find((model) => model.modelId === "fixture-v9-flash");
    expect(row?.displayName).toBeNull();
    expect(row?.contextWindow).toBeNull();
    expect(row?.reasoning.mode).toBe("none");
  });

  it("never lets models.dev override a model Pi's own catalog owns", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list", data: [{ id: "mimo-v2.6-pro" }] })));
    const { repository, models } = fakeRepository([COMPATIBLE_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge(), modelCatalog: modelCatalogPort(MODELS_DEV_BODY) });

    await runtime.providerRegistry.refresh("profile-compatible");

    const row = models.find((model) => model.modelId === "mimo-v2.6-pro");
    expect(row?.displayName).toBeNull();
    expect(row?.contextWindow).toBeNull();
    expect(row?.capabilities.maxOutputTokens).toBeNull();
    expect(row?.reasoning.mode).toBe("none");

    const providers = await runtime.providerRegistry.listProviders();
    const summary = providers[0]?.models.find((model) => model.id === "mimo-v2.6-pro");
    expect(summary).toMatchObject({ name: "MiMo-V2.6-Pro", contextWindow: 1048576, maxTokens: 131072, reasoning: true });
  });

  it("fills in from models.dev a hosted model added by hand before the bundled catalog lists it", async () => {
    const { repository, models } = fakeRepository([ANTHROPIC_PROFILE]);
    const runtime = PiRuntimeFactory.create({ repository, credentialPort: new MockNativeBridge(), modelCatalog: modelCatalogPort(MODELS_DEV_BODY) });

    await runtime.providerRegistry.addManualModel("profile-anthropic", "claude-haiku-6");

    expect(models.find((model) => model.modelId === "claude-haiku-6")).toMatchObject({ displayName: "Claude Haiku 6", contextWindow: 2_000_000, source: "manual" });

    const providers = await runtime.providerRegistry.listProviders();
    const summary = providers[0]?.models.find((model) => model.id === "claude-haiku-6");

    expect(summary).toMatchObject({ name: "Claude Haiku 6", contextWindow: 2_000_000, maxTokens: 64_000, reasoning: true, manual: true });
  });
});

const MODELS_DEV_BODY = {
  anthropic: {
    models: {
      "claude-haiku-6": {
        name: "Claude Haiku 6",
        reasoning: true,
        limit: { context: 2_000_000, output: 64_000 },
        modalities: { input: ["text", "image"] },
      },
    },
  },
  "opencode-go": {
    models: {
      "fixture-v9-flash": {
        name: "Fixture-V9-Flash",
        reasoning: true,
        reasoning_options: [{ type: "effort", values: ["low", "high", "max"] }],
        limit: { context: 1048576, output: 131072 },
        modalities: { input: ["text", "image"] },
      },
      "mimo-v2.6-pro": {
        name: "WRONG NAME",
        reasoning: false,
        limit: { context: 1, output: 1 },
        modalities: { input: ["text"] },
      },
    },
  },
};

function modelCatalogPort(body: unknown, fail = false): ModelCatalogPort
{
  return {
    fetchCatalog: () => fail ? Promise.reject(new Error("models.dev offline")) : Promise.resolve({ notModified: false, etag: '"v1"', body: JSON.stringify(body) }),
  };
}

function llamaCppFetchMock(): Mock<typeof fetch>
{
  return vi.fn<typeof fetch>().mockImplementation((input) => {
    const url = input instanceof Request ? input.url : input.toString();

    if (url.endsWith("/props")) {
      return Promise.resolve(jsonResponse({ default_generation_settings: { n_ctx: 4096 }, model_path: "model.gguf" }));
    }

    return Promise.resolve(jsonResponse({ object: "list", data: [{ id: "llama3.1" }] }));
  });
}

function vllmFetchMock(): Mock<typeof fetch>
{
  return vi.fn<typeof fetch>().mockImplementation((input) => {
    const url = input instanceof Request ? input.url : input.toString();

    if (url.endsWith("/props")) {
      return Promise.resolve(jsonResponse({ object: "list" }));
    }

    return Promise.resolve(jsonResponse({
      object: "list",
      data: [{ id: "llama3.1", owned_by: "vllm", max_model_len: 32768, max_output_tokens: 4096 }],
    }));
  });
}

function storedModel(reasoning: ProviderModelRecord["reasoning"]): ProviderModelRecord
{
  return {
    id: "profile-local:llama3.1",
    profileId: "profile-local",
    modelId: "llama3.1",
    rawId: "llama3.1",
    displayName: "llama3.1",
    contextWindow: 4096,
    isDefault: true,
    createdAt: AT,
    source: "manual",
    discoveryStatus: "current",
    owner: null,
    metadata: {},
    capabilities: {
      supportsToolCalling: "yes",
      supportsImageInput: "unknown",
      contextWindowTokens: 4096,
      maxOutputTokens: 1024,
      notes: [],
    },
    capabilitySource: "user",
    reasoning,
    discoveredAt: AT,
    lastSeenAt: AT,
  };
}
