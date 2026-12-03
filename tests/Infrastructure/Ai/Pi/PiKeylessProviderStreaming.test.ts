import { normalizeContext } from "@earendil-works/pi-ai";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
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

const COMPLETION_STREAM = [
  'data: {"id":"1","object":"chat.completion.chunk","created":0,"model":"llama3.1","choices":[{"index":0,"delta":{"role":"assistant","content":"hi"},"finish_reason":null}]}',
  "",
  'data: {"id":"1","object":"chat.completion.chunk","created":0,"model":"llama3.1","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}',
  "",
  "data: [DONE]",
  "",
].join("\n");

function sseResponse(): Response
{
  return new Response(COMPLETION_STREAM, { status: 200, headers: { "content-type": "text/event-stream" } });
}

function fakeRepository(profiles: readonly ProviderProfileRecord[]): ProviderRepository
{
  return {
    getProfile: (id: string) => Promise.resolve(profiles.find((profile) => profile.id === id) ?? null),
    listProfiles: () => Promise.resolve(profiles),
    listModels: () => Promise.resolve([]),
  } as unknown as ProviderRepository;
}

async function streamLocalCompletion(credential: string | undefined): Promise<{ readonly authorization: string | null; readonly stopReason: string | undefined }>
{
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(sseResponse());
  vi.stubGlobal("fetch", fetchMock);
  const bridge = new MockNativeBridge();

  if (credential !== undefined) {
    bridge.providerCredentials.set(LOCAL_PROFILE.id, credential);
  }

  const runtime = PiRuntimeFactory.create({ repository: fakeRepository([LOCAL_PROFILE]), credentialPort: bridge });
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

  return {
    authorization: new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("authorization"),
    stopReason: message.stopReason,
  };
}

describe("keyless local provider streaming", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("streams a completion without a fabricated Authorization header", async () => {
    const result = await streamLocalCompletion(undefined);

    expect(result.stopReason).toBe("stop");
    expect(result.authorization).toBeNull();
  });

  it("forwards a configured credential instead of the keyless placeholder", async () => {
    const result = await streamLocalCompletion("sk-local-fixture");

    expect(result.stopReason).toBe("stop");
    expect(result.authorization).toBe("Bearer sk-local-fixture");
  });
});
