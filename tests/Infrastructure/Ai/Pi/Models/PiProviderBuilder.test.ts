import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import type { OAuthCredential } from "@earendil-works/pi-ai";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import { PI_DEFAULT_MODEL_CONTEXT_WINDOW, PI_DEFAULT_MODEL_MAX_OUTPUT_TOKENS } from "@/Infrastructure/Ai/Pi/Config/PiDefaultModelMetadata";
import { PiProviderBuilder } from "@/Infrastructure/Ai/Pi/Models/PiProviderBuilder";

const LOCAL_PROFILE: ProviderProfile = {
  id: "profile-local",
  name: "llama.cpp",
  kind: "local",
  baseUrl: "http://127.0.0.1:8000/v1",
};

const OPENCODE_PROFILE: ProviderProfile = {
  id: "profile-opencode",
  name: "OpencodeGo",
  kind: "openai-compatible",
  baseUrl: "https://opencode.ai/zen/go/v1/",
};

const CODEX_PROFILE: ProviderProfile = {
  id: "profile-codex",
  name: "ChatGPT",
  kind: "codex",
  baseUrl: "https://chatgpt.com/backend-api",
};

const ANTHROPIC_PROFILE: ProviderProfile = {
  id: "profile-anthropic",
  name: "Claude",
  kind: "anthropic",
  baseUrl: "https://api.anthropic.com",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PiProviderBuilder custom models", () => {
  it("uses the persisted seed limits and reasoning capability", async () => {
    const provider = await PiProviderBuilder.build(LOCAL_PROFILE, [{
      modelId: "llama3.1",
      name: null,
      contextWindow: 4096,
      maxOutputTokens: 1024,
      reasoning: PiReasoningConfigFactory.budget("thinking_budget_tokens"),
      imageInput: false,
    }]);

    const [model] = provider.getModels();

    expect(model).toMatchObject({
      id: "llama3.1",
      contextWindow: 4096,
      maxTokens: 1024,
      reasoning: true,
      input: ["text"],
      compat: {
        supportsReasoningEffort: false,
        supportsThinkingTokenBudget: true,
        thinkingTokenBudgetField: "thinking_budget_tokens",
      },
    });
  });

  it("falls back to documented defaults and no reasoning when the seed is unknown", async () => {
    const provider = await PiProviderBuilder.build(LOCAL_PROFILE, [{
      modelId: "unknown-model",
      name: null,
      contextWindow: null,
      maxOutputTokens: null,
      reasoning: PiReasoningConfigFactory.none(),
      imageInput: null,
    }]);

    expect(provider.getModels()[0]).toMatchObject({
      contextWindow: PI_DEFAULT_MODEL_CONTEXT_WINDOW,
      maxTokens: PI_DEFAULT_MODEL_MAX_OUTPUT_TOKENS,
      reasoning: false,
      input: ["text", "image"],
    });
  });

  it("never derives the output ceiling from a larger context window", async () => {
    const provider = await PiProviderBuilder.build(LOCAL_PROFILE, [{
      modelId: "mimo-v2.6-flash",
      name: null,
      contextWindow: 1000000,
      maxOutputTokens: null,
      reasoning: PiReasoningConfigFactory.none(),
      imageInput: null,
    }]);

    const [model] = provider.getModels();
    expect(model?.contextWindow).toBe(1000000);
    expect(model?.maxTokens).toBe(PI_DEFAULT_MODEL_MAX_OUTPUT_TOKENS);
  });

  it("uses the provider-reported seed name for a synthesized model", async () => {
    const provider = await PiProviderBuilder.build(LOCAL_PROFILE, [{
      modelId: "mimo-v2.6-pro",
      name: "MiMo V2.6 Pro",
      contextWindow: null,
      maxOutputTokens: null,
      reasoning: PiReasoningConfigFactory.none(),
      imageInput: null,
    }]);

    expect(provider.getModels()[0]).toMatchObject({
      id: "mimo-v2.6-pro",
      name: "MiMo V2.6 Pro",
    });
  });

  it("advertises exactly the configured effort levels", async () => {
    const provider = await PiProviderBuilder.build(LOCAL_PROFILE, [{
      modelId: "m",
      name: null,
      contextWindow: null,
      maxOutputTokens: null,
      reasoning: {
        ...PiReasoningConfigFactory.budget("thinking_budget_tokens"),
        levels: ["off", "low", "high", "xhigh"],
      },
      imageInput: null,
    }]);

    expect(getSupportedThinkingLevels(provider.getModels()[0]!)).toEqual(["off", "low", "high", "xhigh"]);
  });

  it("reuses a known built-in catalog for a custom profile matched by base URL", async () => {
    const provider = await PiProviderBuilder.build(OPENCODE_PROFILE, [{
      modelId: "muse-spark-1.3-contributor",
      name: null,
      contextWindow: null,
      maxOutputTokens: null,
      reasoning: PiReasoningConfigFactory.none(),
      imageInput: null,
    }]);

    const [model] = provider.getModels();

    expect(model).toMatchObject({
      id: "muse-spark-1.3-contributor",
      provider: "profile-opencode",
      reasoning: true,
      contextWindow: 1048576,
      maxTokens: 131072,
      api: "openai-responses",
    });
  });
});

describe("PiProviderBuilder catalog addresses", () => {
  it("keeps each catalog model's own address on the profile's host", async () => {
    const provider = await PiProviderBuilder.build(OPENCODE_PROFILE, []);
    const byId = new Map(provider.getModels().map((model) => [model.id, model]));

    expect(byId.get("minimax-m3")).toMatchObject({ api: "anthropic-messages", baseUrl: "https://opencode.ai/inference/go/anthropic", provider: "profile-opencode" });
    expect(byId.get("muse-spark-1.3-contributor")?.baseUrl).toBe("https://opencode.ai/inference/go/openai/v1");
  });

  it("offers no upstream sign-in NoSVG cannot run", async () => {
    const provider = await PiProviderBuilder.build({ id: "profile-openai", name: "OpenAI", kind: "openai", baseUrl: "https://api.openai.com/v1" }, []);

    expect(provider.auth.oauth).toBeUndefined();
    expect(provider.auth.apiKey).toBeDefined();
  });
});

describe("PiProviderBuilder subscription OAuth", () => {
  it("installs the eager Codex OAuth without any dynamic import", async () => {
    const provider = await PiProviderBuilder.build(CODEX_PROFILE, []);
    const oauth = provider.auth.oauth;

    expect(oauth?.isSubscription).toBe(true);
    expect(oauth?.name).toBe("OpenAI (ChatGPT Plus/Pro)");

    const credential: OAuthCredential = { type: "oauth", access: "access-1", refresh: "refresh-1", expires: 1 };
    await expect(oauth?.toAuth(credential)).resolves.toEqual({ apiKey: "access-1" });
  });

  it("installs the eager Claude OAuth without any dynamic import", async () => {
    const provider = await PiProviderBuilder.build(ANTHROPIC_PROFILE, []);
    const oauth = provider.auth.oauth;

    expect(oauth?.isSubscription).toBe(true);
    expect(oauth?.name).toBe("Anthropic (Claude Pro/Max)");

    const credential: OAuthCredential = { type: "oauth", access: "access-1", refresh: "refresh-1", expires: 1 };
    await expect(oauth?.toAuth(credential)).resolves.toEqual({ apiKey: "access-1" });
  });

  it("refreshes through the global fetch when no native transport is given", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(JSON.stringify({ access_token: "new-access", refresh_token: "new-refresh", expires_in: 3600 }), { status: 200 })));
    const provider = await PiProviderBuilder.build(ANTHROPIC_PROFILE, []);
    const credential: OAuthCredential = { type: "oauth", access: "old-access", refresh: "old-refresh", expires: 1 };

    const refreshed = await provider.auth.oauth?.refresh(credential, new AbortController().signal);

    expect(refreshed).toMatchObject({ type: "oauth", access: "new-access", refresh: "new-refresh" });
  });

  it("leaves key-only providers untouched", async () => {
    const provider = await PiProviderBuilder.build(LOCAL_PROFILE, []);

    expect(provider.auth.oauth).toBeUndefined();
  });
});

describe("PiProviderBuilder hosted models newer than the catalog", () => {
  it("calls a model released after the catalog like its newest cataloged sibling, with its own stored limits and no borrowed price", async () => {
    const provider = await PiProviderBuilder.build(ANTHROPIC_PROFILE, [{
      modelId: "claude-haiku-6",
      name: "Claude Haiku 6",
      contextWindow: 2_000_000,
      maxOutputTokens: null,
      reasoning: PiReasoningConfigFactory.none(),
      imageInput: null,
    }]);

    const models = new Map(provider.getModels().map((model) => [model.id, model]));
    const sibling = models.get("claude-haiku-5-5");

    expect(models.get("claude-haiku-6")).toMatchObject({
      name: "Claude Haiku 6",
      provider: "profile-anthropic",
      api: "anthropic-messages",
      reasoning: true,
      compat: sibling?.compat,
      thinkingLevelMap: sibling?.thinkingLevelMap,
      contextWindow: 2_000_000,
      maxTokens: sibling?.maxTokens,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    });
  });
});
