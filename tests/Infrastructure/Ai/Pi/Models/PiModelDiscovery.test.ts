import { afterEach, describe, expect, it, vi } from "vitest";

import { PiModelDiscovery } from "@/Infrastructure/Ai/Pi/Models/PiModelDiscovery";

function jsonResponse(body: unknown, status = 200): Response
{
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("PiModelDiscovery", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lists de-duplicated models with optional metadata", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({
      object: "list",
      data: [
        { id: "llama3.1", owned_by: "vllm", max_model_len: 32768, max_output_tokens: 4096 },
        { id: "qwen2.5" },
        { id: "llama3.1" },
      ],
    }));

    vi.stubGlobal("fetch", fetchMock);

    const models = await PiModelDiscovery.listModels({
      baseUrl: "http://127.0.0.1:11434/v1",
      credential: undefined,
      signal: new AbortController().signal,
    });

    expect(models).toEqual([
      { id: "llama3.1", name: null, contextWindow: 32768, maxOutputTokens: 4096, owner: "vllm" },
      { id: "qwen2.5", name: null, contextWindow: null, maxOutputTokens: null, owner: null },
    ]);

    expect(fetchMock.mock.calls[0]?.[0]).toBe("http://127.0.0.1:11434/v1/models");
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({ accept: "application/json" });
  });

  it("parses the common OpenAI-compatible context field names", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({
        data: [
          { id: "a", context_length: 8192 },
          { id: "b", max_context_length: "16384" },
        ],
      })),
    );

    const models = await PiModelDiscovery.listModels({
      baseUrl: "https://api.example.com/v1",
      credential: { type: "api_key", key: "sk-test-fixture" },
      signal: new AbortController().signal,
    });

    expect(models).toEqual([
      { id: "a", name: null, contextWindow: 8192, maxOutputTokens: null, owner: null },
      { id: "b", name: null, contextWindow: 16384, maxOutputTokens: null, owner: null },
    ]);
  });

  it("captures a provider-reported display name and ignores one that repeats the id", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({
        data: [
          { id: "deepseek-v4-flash", name: "DeepSeek V4 Flash" },
          { id: "glm-5.1", name: "glm-5.1" },
          { id: "mimo-v2.6-pro", display_name: "MiMo V2.6 Pro" },
        ],
      })),
    );

    const models = await PiModelDiscovery.listModels({
      baseUrl: "https://opencode.ai/zen/go/v1",
      credential: undefined,
      signal: new AbortController().signal,
    });

    expect(models).toEqual([
      { id: "deepseek-v4-flash", name: "DeepSeek V4 Flash", contextWindow: null, maxOutputTokens: null, owner: null },
      { id: "glm-5.1", name: null, contextWindow: null, maxOutputTokens: null, owner: null },
      { id: "mimo-v2.6-pro", name: "MiMo V2.6 Pro", contextWindow: null, maxOutputTokens: null, owner: null },
    ]);
  });

  it("sends a bearer token only when an api-key credential is present", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ models: [{ name: "qwen2.5" }] }));
    vi.stubGlobal("fetch", fetchMock);

    await PiModelDiscovery.listModels({
      baseUrl: "https://api.example.com/v1",
      credential: { type: "api_key", key: "sk-test-fixture" },
      signal: new AbortController().signal,
    });

    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({
      accept: "application/json",
      authorization: "Bearer sk-test-fixture",
    });
  });

  it("throws when the endpoint rejects the request", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ error: "nope" }, 401)));

    await expect(PiModelDiscovery.listModels({
      baseUrl: "https://api.example.com/v1",
      credential: undefined,
      signal: new AbortController().signal,
    })).rejects.toThrow("HTTP 401");
  });

  it("lists a public model list again without the credential its route refused", async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ error: { message: "Invalid credential" } }, 401))
      .mockResolvedValueOnce(jsonResponse({ data: [{ id: "glm-5.3" }] }));

    vi.stubGlobal("fetch", fetchMock);

    const models = await PiModelDiscovery.listModels({
      baseUrl: "https://opencode.ai/zen/go/v1",
      credential: { type: "api_key", key: "sk-test-fixture" },
      signal: new AbortController().signal,
    });

    expect(models.map((model) => model.id)).toEqual(["glm-5.3"]);
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toEqual({ accept: "application/json" });
  });
});
