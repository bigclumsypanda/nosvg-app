import { normalizeContext } from "@earendil-works/pi-ai";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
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

const OPENCODE_PROFILE: ProviderProfileRecord = {
  id: "profile-opencode",
  name: "OpencodeGo",
  providerType: "openai-compatible",
  baseUrl: "https://opencode.ai/zen/go/v1/",
  isDefault: false,
  createdAt: AT,
  updatedAt: AT,
};

const COMPLETION_STREAM = [
  'data: {"id":"1","object":"chat.completion.chunk","created":0,"model":"llama3.1","choices":[{"index":0,"delta":{"role":"assistant","content":"hi"},"finish_reason":null}]}',
  "",
  'data: {"id":"1","object":"chat.completion.chunk","created":0,"model":"llama3.1","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}',
  "",
  "data: [DONE]",
  "",
].join("\n");

function fakeRepository(profiles: readonly ProviderProfileRecord[]): ProviderRepository
{
  return {
    getProfile: (id: string) => Promise.resolve(profiles.find((profile) => profile.id === id) ?? null),
    listProfiles: () => Promise.resolve(profiles),
    listModels: () => Promise.resolve([]),
  } as unknown as ProviderRepository;
}

describe("Pi provider native transport", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("streams through the injected native fetch instead of the webview fetch", async () => {
    const globalFetch = vi.fn<typeof fetch>().mockRejectedValue(new Error("blocked by CORS"));
    vi.stubGlobal("fetch", globalFetch);
    const nativeFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response(COMPLETION_STREAM, { status: 200, headers: { "content-type": "text/event-stream" } }));
    const providerHttp = { createFetch: () => nativeFetch } as unknown as ProviderHttpPort;

    const runtime = PiRuntimeFactory.create({
      repository: fakeRepository([LOCAL_PROFILE]),
      credentialPort: new MockNativeBridge(),
      providerHttp,
    });

    const model = await runtime.modelRuntime.resolveModel(LOCAL_PROFILE.id, "llama3.1");

    if (model === null) {
      throw new Error("expected a local model");
    }

    const stream = await runtime.modelRuntime.streamFn(
      model,
      normalizeContext({
        messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
      }),
    );

    const message = await stream.result();

    expect(message.stopReason).toBe("stop");
    expect(nativeFetch).toHaveBeenCalled();
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("forwards the session id under the endpoint's session header", async () => {
    let captured: Headers | undefined;

    const nativeFetch = vi.fn<typeof fetch>().mockImplementation((_input, init) => {
      captured = new Headers(init?.headers);

      return Promise.resolve(new Response("{}", { status: 500, headers: { "content-type": "application/json" } }));
    });

    const providerHttp = { createFetch: () => nativeFetch } as unknown as ProviderHttpPort;
    const bridge = new MockNativeBridge();
    bridge.providerCredentials.set(OPENCODE_PROFILE.id, "sk-test-fixture");

    const runtime = PiRuntimeFactory.create({
      repository: fakeRepository([OPENCODE_PROFILE]),
      credentialPort: bridge,
      providerHttp,
    });

    const model = await runtime.modelRuntime.resolveModel(OPENCODE_PROFILE.id, "muse-spark-1.3-contributor");

    if (model === null) {
      throw new Error("expected an opencode model");
    }

    const stream = await runtime.modelRuntime.streamFn(
      model,
      normalizeContext({
        messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
      }),
      { sessionId: "chat-123" },
    );

    await stream.result();

    expect(nativeFetch).toHaveBeenCalled();
    expect(captured?.get("x-opencode-session")).toBe("chat-123");
  });
});
