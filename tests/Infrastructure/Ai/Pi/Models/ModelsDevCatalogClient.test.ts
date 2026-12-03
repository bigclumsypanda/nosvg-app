import { describe, expect, it, vi } from "vitest";

import type { ModelCatalogPort } from "@/Application/Ports/Interfaces/ModelCatalogPort";
import { ModelsDevCatalogClient } from "@/Infrastructure/Ai/Pi/Models/ModelsDevCatalogClient";

function catalogBody(): string
{
  return JSON.stringify({
    "opencode-go": {
      models: {
        "mimo-v2.6-flash": { name: "MiMo-V2.6-Flash", reasoning: true, limit: { context: 1048576, output: 131072 }, modalities: { input: ["text", "image"] } },
      },
    },
  });
}

describe("ModelsDevCatalogClient", () => {
  it("parses once and serves subsequent loads from the session cache", async () => {
    const fetchCatalog = vi.fn<ModelCatalogPort["fetchCatalog"]>().mockResolvedValue({ notModified: false, etag: '"v1"', body: catalogBody() });
    const client = new ModelsDevCatalogClient({ fetchCatalog }, ["opencode-go"]);

    const first = await client.load();
    const second = await client.load();

    expect(fetchCatalog).toHaveBeenCalledTimes(1);
    expect(fetchCatalog.mock.calls[0]?.[0].etag).toBeNull();
    expect(second).toBe(first);

    expect(first?.get("opencode-go")?.get("mimo-v2.6-flash")).toMatchObject({
      name: "MiMo-V2.6-Flash",
      reasoning: true,
      contextWindow: 1048576,
      maxOutputTokens: 131072,
      imageInput: true,
    });
  });

  it("shares one in-flight request between concurrent callers", async () => {
    const fetchCatalog = vi.fn<ModelCatalogPort["fetchCatalog"]>().mockResolvedValue({ notModified: false, etag: null, body: catalogBody() });
    const client = new ModelsDevCatalogClient({ fetchCatalog }, ["opencode-go"]);

    await Promise.all([client.load(), client.load(), client.load()]);

    expect(fetchCatalog).toHaveBeenCalledTimes(1);
  });

  it("degrades to null on a request error, a malformed body and an abort", async () => {
    const failing = new ModelsDevCatalogClient({ fetchCatalog: vi.fn().mockRejectedValue(new Error("offline")) }, ["opencode-go"]);
    const malformed = new ModelsDevCatalogClient({ fetchCatalog: vi.fn().mockResolvedValue({ notModified: false, etag: null, body: "not json" }) }, ["opencode-go"]);

    const hanging: ModelCatalogPort = {
      fetchCatalog: ({ signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            const reason: unknown = signal.reason;
            reject(reason instanceof Error ? reason : new Error("aborted"));
          }, { once: true });
        }),
    };

    const aborted = new ModelsDevCatalogClient(hanging, ["opencode-go"], 10);

    await expect(failing.load()).resolves.toBeNull();
    await expect(malformed.load()).resolves.toEqual(new Map());
    await expect(aborted.load()).resolves.toBeNull();
  });

  it("remembers the validator from a 304 and revalidates on the next load", async () => {
    let call = 0;

    const fetchCatalog = vi.fn<ModelCatalogPort["fetchCatalog"]>().mockImplementation(() => {
      call += 1;

      if (call === 1) {
        return Promise.resolve({ notModified: true, etag: '"v2"', body: null });
      }

      return Promise.resolve({ notModified: false, etag: '"v2"', body: catalogBody() });
    });

    const client = new ModelsDevCatalogClient({ fetchCatalog }, ["opencode-go"]);

    await expect(client.load()).resolves.toBeNull();
    const catalog = await client.load();

    expect(catalog?.get("opencode-go")?.size).toBe(1);
    expect(fetchCatalog.mock.calls[1]?.[0].etag).toBe('"v2"');
  });
});
