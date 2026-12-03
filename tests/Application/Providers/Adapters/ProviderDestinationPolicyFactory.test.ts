import { describe, expect, it } from "vitest";

import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { ProviderDestinationPolicyFactory } from "@/Application/Providers/Adapters/ProviderDestinationPolicyFactory";

function profile(kind: ProviderProfile["kind"], baseUrl: string): ProviderProfile
{
  return { id: "profile-1", name: "Test", kind, baseUrl };
}

describe("ProviderDestinationPolicyFactory subscription origins", () => {
  it("pins a codex profile to the inference and token origins", () => {
    const policy = ProviderDestinationPolicyFactory.create(profile("codex", "https://chatgpt.com/backend-api"));

    expect(policy.allowedOrigins).toEqual(["https://chatgpt.com", "https://auth.openai.com"]);
    expect(policy.allowLocalInference).toBe(false);
  });

  it("adds the platform token origin to anthropic profiles", () => {
    const policy = ProviderDestinationPolicyFactory.create(profile("anthropic", "https://api.anthropic.com"));

    expect(policy.allowedOrigins).toEqual(["https://api.anthropic.com", "https://platform.claude.com"]);
  });

  it("adds xAI's auth origin to profiles of its API host", () => {
    const policy = ProviderDestinationPolicyFactory.create(profile("openai-compatible", "https://api.x.ai/v1"));

    expect(policy.allowedOrigins).toEqual(["https://api.x.ai", "https://auth.x.ai"]);
  });

  it("keeps key-only profiles on their single inference origin", () => {
    const policy = ProviderDestinationPolicyFactory.create(profile("openai", "https://api.openai.com"));

    expect(policy.allowedOrigins).toEqual(["https://api.openai.com"]);
  });

  it("still rejects a codex profile pointed at a foreign host", () => {
    expect(() => ProviderDestinationPolicyFactory.create(profile("codex", "https://evil.example.com"))).toThrow("must use https://chatgpt.com");
  });
});
