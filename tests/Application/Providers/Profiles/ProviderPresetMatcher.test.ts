import { describe, expect, it } from "vitest";

import { ProviderPresetMatcher } from "@/Application/Providers/Profiles/ProviderPresetMatcher";

describe("ProviderPresetMatcher", () => {
  it("finds the provider a saved profile is, by its kind or address", () => {
    expect(ProviderPresetMatcher.forProfile("anthropic", "https://api.anthropic.com").id).toBe("anthropic");
    expect(ProviderPresetMatcher.forProfile("codex", "https://chatgpt.com/backend-api").id).toBe("chatgpt");
    expect(ProviderPresetMatcher.forProfile("openai-compatible", "https://opencode.ai/zen/go/v1/").id).toBe("opencode-go");
    expect(ProviderPresetMatcher.forProfile("openai-compatible", "https://opencode.ai/inference/go/v1").id).toBe("opencode-go");
    expect(ProviderPresetMatcher.forProfile("openai-compatible", "https://opencode.ai/zen/v1").id).toBe("opencode-zen");
    expect(ProviderPresetMatcher.forProfile("openai-compatible", "https://api.together.xyz/v1").id).toBe("together");
    expect(ProviderPresetMatcher.forProfile("local", "http://127.0.0.1:8080/v1").id).toBe("server");
    expect(ProviderPresetMatcher.forProfile("openai-compatible", "https://llm.example.com/v1").id).toBe("server");
  });

  it("saves a server on this computer as local and any other one as compatible", () => {
    expect(ProviderPresetMatcher.serverKind("http://localhost:1234/v1")).toBe("local");
    expect(ProviderPresetMatcher.serverKind(" http://127.0.0.1:11434/v1 ")).toBe("local");
    expect(ProviderPresetMatcher.serverKind("https://llm.example.com/v1")).toBe("openai-compatible");
    expect(ProviderPresetMatcher.serverKind("not a url")).toBe("openai-compatible");
  });
});
