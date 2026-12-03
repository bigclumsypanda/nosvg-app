import { describe, expect, it } from "vitest";

import { CODEX_BASE_URL } from "@/Application/Providers/Pi/Config/PiFixedProviderEndpoints";
import { ProviderProfileMapper } from "@/Application/Providers/Profiles/ProviderProfileMapper";

describe("ProviderProfileMapper", () => {
  it("pins the codex base URL to the fixed subscription endpoint", () => {
    const input = ProviderProfileMapper.input({ name: "ChatGPT", kind: "codex", baseUrl: "https://evil.example.com" }, "profile-codex", null, "2026-09-20T00:00:00.000Z");

    expect(input.baseUrl).toBe(CODEX_BASE_URL);
  });

  it("trims custom base URLs for other kinds", () => {
    const input = ProviderProfileMapper.input({ name: "Custom", kind: "openai-compatible", baseUrl: "  https://api.example.com/v1  " }, "profile-custom", null, "2026-09-20T00:00:00.000Z");

    expect(input.baseUrl).toBe("https://api.example.com/v1");
  });

  it("drops an endpoint path the provider's SDK adds itself, also from a profile saved with one", () => {
    const anthropic = ProviderProfileMapper.input({ name: "Anthropic", kind: "anthropic", baseUrl: "https://api.anthropic.com/v1/messages/" }, "profile-a", null, "2026-10-26T00:00:00.000Z");

    const compatible = ProviderProfileMapper.input(
      { name: "Custom", kind: "openai-compatible", baseUrl: "https://api.example.com/v1/chat/completions" },
      "profile-c",
      null,
      "2026-10-26T00:00:00.000Z",
    );

    expect(anthropic.baseUrl).toBe("https://api.anthropic.com");
    expect(compatible.baseUrl).toBe("https://api.example.com/v1");
    expect(ProviderProfileMapper.fromRecord({ ...ProviderProfileMapper.toRecord(anthropic), baseUrl: "https://api.anthropic.com/v1/messages" }).baseUrl).toBe("https://api.anthropic.com");
  });
});
