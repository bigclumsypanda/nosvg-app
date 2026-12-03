import { describe, expect, it, vi } from "vitest";

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));

vi.mock("@tauri-apps/plugin-http", () => ({ fetch: fetchMock }));

import { ModelCatalogAdapter } from "@/Infrastructure/Native/Tauri/Adapters/ModelCatalogAdapter";
import { MODEL_CATALOG_URL } from "@/Infrastructure/Native/Tauri/Config/ModelCatalogTransportConfig";

const SIGNAL = new AbortController().signal;

describe("model catalog adapter", () => {
  it("fetches the fixed public catalog without credentials", async () => {
    fetchMock.mockResolvedValue(new Response('{"opencode-go":{}}', { status: 200, headers: { etag: '"abc"', "content-type": "application/json" } }));

    const response = await ModelCatalogAdapter.create().fetchCatalog({ etag: null, signal: SIGNAL });

    expect(response).toEqual({ notModified: false, etag: '"abc"', body: '{"opencode-go":{}}' });

    expect(fetchMock).toHaveBeenCalledWith(MODEL_CATALOG_URL, {
      method: "GET",
      headers: { accept: "application/json" },
      redirect: "error",
      signal: SIGNAL,
    });
  });

  it("sends the stored validator and maps a 304 to notModified", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 304, headers: { etag: '"abc"' } }));

    const response = await ModelCatalogAdapter.create().fetchCatalog({ etag: '"abc"', signal: SIGNAL });

    expect(response).toEqual({ notModified: true, etag: '"abc"', body: null });

    expect(fetchMock).toHaveBeenCalledWith(
      MODEL_CATALOG_URL,
      expect.objectContaining({
        headers: { accept: "application/json", "if-none-match": '"abc"' },
      }),
    );
  });

  it("rejects an unsuccessful response instead of parsing it", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 503 }));

    await expect(ModelCatalogAdapter.create().fetchCatalog({ etag: null, signal: SIGNAL })).rejects.toThrow("HTTP 503");
  });
});
