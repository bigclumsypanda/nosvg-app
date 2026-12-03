import { afterEach, describe, expect, it, vi } from "vitest";

import type { PiDiscoveredModel } from "@/Infrastructure/Ai/Pi/Interfaces/PiDiscoveredModel";
import { PiLocalBackendDetector } from "@/Infrastructure/Ai/Pi/Models/PiLocalBackendDetector";

function jsonResponse(body: unknown, status = 200): Response
{
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function model(owner: string | null): PiDiscoveredModel
{
  return { id: "m", name: null, contextWindow: null, maxOutputTokens: null, owner };
}

describe("PiLocalBackendDetector", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("detects llama.cpp from its /props shape at the server root and reads the runtime context", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({
      default_generation_settings: { n_ctx: 4096 },
      model_path: "model.gguf",
    }));

    vi.stubGlobal("fetch", fetchMock);

    await expect(PiLocalBackendDetector.detect({ baseUrl: "http://127.0.0.1:8000/v1", models: [] }))
      .resolves.toEqual({ backend: "llama.cpp", contextWindow: 4096 });

    expect(fetchMock.mock.calls[0]?.[0]).toBe("http://127.0.0.1:8000/props");
  });

  it("detects vLLM and SGLang from the provider-reported owner", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list" })));

    await expect(PiLocalBackendDetector.detect({ baseUrl: "http://127.0.0.1:8000/v1", models: [model("vllm")] }))
      .resolves.toEqual({ backend: "vllm", contextWindow: null });

    await expect(PiLocalBackendDetector.detect({ baseUrl: "http://127.0.0.1:8000/v1", models: [model("sglang")] }))
      .resolves.toEqual({ backend: "sglang", contextWindow: null });
  });

  it("detects OpenRouter from the host", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list" })));

    await expect(PiLocalBackendDetector.detect({ baseUrl: "https://openrouter.ai/api/v1", models: [] }))
      .resolves.toEqual({ backend: "openrouter", contextWindow: null });
  });

  it("returns an unknown backend for an unrecognized endpoint or a failed probe", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ object: "list" })));

    await expect(PiLocalBackendDetector.detect({ baseUrl: "http://127.0.0.1:8000/v1", models: [] }))
      .resolves.toEqual({ backend: null, contextWindow: null });

    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new Error("connection refused")));

    await expect(PiLocalBackendDetector.detect({ baseUrl: "http://127.0.0.1:8000/v1", models: [] }))
      .resolves.toEqual({ backend: null, contextWindow: null });
  });
});
