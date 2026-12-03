import { describe, expect, it } from "vitest";

import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import { PiRuntimeFactory } from "@/Infrastructure/Ai/Pi/Models/PiRuntimeFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const LOCAL_PROFILE: ProviderProfileRecord = {
  id: "profile-local",
  name: "Local Ollama",
  providerType: "local",
  baseUrl: "http://127.0.0.1:11434/v1",
  isDefault: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const COMPATIBLE_PROFILE: ProviderProfileRecord = {
  id: "profile-compatible",
  name: "Hosted compatible",
  providerType: "openai-compatible",
  baseUrl: "https://api.example.com/v1",
  isDefault: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const CODEX_PROFILE: ProviderProfileRecord = {
  id: "profile-codex",
  name: "ChatGPT subscription",
  providerType: "codex",
  baseUrl: "https://chatgpt.com/backend-api",
  isDefault: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function fakeRepository(profiles: readonly ProviderProfileRecord[], models: readonly ProviderModelRecord[] = []): ProviderRepository
{
  return {
    getProfile: (id: string) => Promise.resolve(profiles.find((profile) => profile.id === id) ?? null),
    listProfiles: () => Promise.resolve(profiles),
    listModels: (profileId: string) => Promise.resolve(models.filter((model) => model.profileId === profileId)),
  } as unknown as ProviderRepository;
}

function createRuntime(profiles: readonly ProviderProfileRecord[], options: { readonly credential?: string } = {})
{
  const bridge = new MockNativeBridge();

  if (options.credential !== undefined) {
    bridge.providerCredentials.set(profiles[0]?.id ?? "profile-local", options.credential);
  }

  return {
    runtime: PiRuntimeFactory.create({ repository: fakeRepository(profiles), credentialPort: bridge }),
    bridge,
  };
}

describe("PiRuntimeFactory", () => {
  it("resolves a custom local model with a synthesized OpenAI-compatible api", async () => {
    const { runtime } = createRuntime([LOCAL_PROFILE]);
    const model = await runtime.modelRuntime.resolveModel("profile-local", "llama3.1");

    expect(runtime.modelRuntime.streamFn).toBeTypeOf("function");

    expect(model).toMatchObject({
      id: "llama3.1",
      provider: "profile-local",
      baseUrl: "http://127.0.0.1:11434/v1",
      api: "openai-completions",
    });
  });

  it("returns null for an unknown profile", async () => {
    const { runtime } = createRuntime([LOCAL_PROFILE]);

    expect(await runtime.modelRuntime.resolveModel("missing", "llama3.1")).toBeNull();
  });

  it("exposes Pi thinking-level support and clamping", async () => {
    const { runtime } = createRuntime([LOCAL_PROFILE]);
    const model = await runtime.modelRuntime.resolveModel("profile-local", "llama3.1");

    if (model === null) {
      throw new Error("expected a model");
    }

    expect(runtime.modelRuntime.supportedThinkingLevels(model)).toContain("off");
    expect(runtime.modelRuntime.clampThinkingLevel(model, "high")).toBe("off");
  });

  it("lists providers with safe auth metadata and no secret", async () => {
    const { runtime } = createRuntime([LOCAL_PROFILE], { credential: "sk-test-fixture" });
    const providers = await runtime.providerRegistry.listProviders();

    expect(providers).toHaveLength(1);
    expect(providers[0]?.auth).toMatchObject({ state: "configured", type: "api_key" });
    expect(JSON.stringify(providers)).not.toContain("sk-test-fixture");
  });

  it("reports a keyless local provider as configured without fabricating a key", async () => {
    const { runtime } = createRuntime([LOCAL_PROFILE]);
    const result = await runtime.authPort.refresh("profile-local");

    expect(result.status).toBe("resolved");

    if (result.status === "resolved") {
      expect(result.auth.apiKey).toBeUndefined();
    }
  });

  it("persists an API-key login through the provider-owned Pi login flow", async () => {
    const { runtime, bridge } = createRuntime([COMPATIBLE_PROFILE]);

    const outcome = await runtime.authPort.login({
      providerId: "profile-compatible",
      method: "api_key",
      signal: new AbortController().signal,
      interaction: {
        notify: () => undefined,
        prompt: () => Promise.resolve("sk-new-key"),
      },
    });

    expect(outcome, JSON.stringify(outcome)).toMatchObject({ status: "completed" });
    expect(await bridge.getProviderCredential("profile-compatible")).toContain("api_key");
  });

  it("reports the precise unsupported state for Node-only OAuth without a helper", async () => {
    const { runtime } = createRuntime([COMPATIBLE_PROFILE]);

    const outcome = await runtime.authPort.login({
      providerId: "profile-compatible",
      method: "oauth",
      signal: new AbortController().signal,
      interaction: { notify: () => undefined, prompt: () => Promise.resolve("") },
    });

    expect(outcome).toMatchObject({ status: "unsupported", reason: "oauth-requires-auth-helper" });
  });

  it("routes subscription OAuth through the loopback helper when the bridge provides it", async () => {
    const bridge = new MockNativeBridge();

    const runtime = PiRuntimeFactory.create({
      repository: fakeRepository([CODEX_PROFILE]),
      credentialPort: bridge,
      loopback: bridge,
    });

    const outcome = await runtime.authPort.login({
      providerId: "profile-codex",
      method: "oauth",
      signal: new AbortController().signal,
      interaction: { notify: () => undefined, prompt: () => Promise.reject(new Error("no manual code")) },
    });

    expect(outcome.status).toBe("failed");
    expect(bridge.openedExternalUrls).toHaveLength(1);
    expect(bridge.openedExternalUrls[0]).toContain("https://auth.openai.com/oauth/authorize");
    const opened = new URL(bridge.openedExternalUrls[0] ?? "");
    expect(opened.searchParams.get("redirect_uri")).toBe("http://localhost:1455/auth/callback");
  });

  it("keeps the helper-less unsupported path when explicitly disabled", async () => {
    const bridge = new MockNativeBridge();

    const runtime = PiRuntimeFactory.create({
      repository: fakeRepository([CODEX_PROFILE]),
      credentialPort: bridge,
      loopback: bridge,
      helper: null,
    });

    const outcome = await runtime.authPort.login({
      providerId: "profile-codex",
      method: "oauth",
      signal: new AbortController().signal,
      interaction: { notify: () => undefined, prompt: () => Promise.resolve("") },
    });

    expect(outcome).toMatchObject({ status: "unsupported", reason: "oauth-requires-auth-helper" });
    expect(bridge.openedExternalUrls).toHaveLength(0);
  });

  it("invalidates auth immediately on logout and notifies subscribers", async () => {
    const { runtime } = createRuntime([COMPATIBLE_PROFILE], { credential: "sk-to-remove" });
    let notified = 0;

    const unsubscribe = runtime.providerRegistry.subscribe(() => {
      notified += 1;
    });

    await runtime.authPort.logout("profile-compatible");
    unsubscribe();

    expect(notified).toBeGreaterThan(0);
    await expect(runtime.authPort.refresh("profile-compatible")).resolves.toMatchObject({ status: "not-configured" });
  });
});
