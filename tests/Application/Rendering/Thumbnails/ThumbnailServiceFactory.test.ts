import { describe, expect, it, vi } from "vitest";

import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";

import { ThumbnailCacheKey } from "@/Application/Rendering/Cache/ThumbnailCacheKey";
import type { ThumbnailRequest } from "@/Application/Rendering/Interfaces/ThumbnailRequest";
import { ThumbnailServiceFactory } from "@/Application/Rendering/Thumbnails/ThumbnailServiceFactory";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

function request(visualRevision: number, overrides: Partial<ThumbnailRequest> = {}): ThumbnailRequest
{
  return {
    documentId: "document-1",
    visualRevision,
    svg: SVG,
    sanitized: true,
    settings: { width: 32, height: 24, ...overrides.settings },
    ...overrides,
  };
}

function renderer(render: (input: RenderPngRequest) => Promise<RenderPngResult> = (input) =>
  Promise.resolve({
    bytes: new Uint8Array([137, 80, 78, 71, input.revision ?? 0]),
    width: input.width ?? 1,
    height: input.height ?? 1,
    revision: input.revision,
    warnings: [],
  })): RendererAccessPort & { callCount(): number }
{
  let calls = 0;

  return {
    renderPng: (input) => {
      calls += 1;

      return render(input);
    },
    callCount: () => calls,
  };
}

describe("thumbnail service", () => {
  it("hits the visual cache for the same document revision and settings", async () => {
    const native = renderer();
    const service = ThumbnailServiceFactory.create({ renderer: native });

    const first = await service.render(request(4));
    const second = await service.render(request(4));

    expect(first.status).toBe("ready");
    expect(second.status).toBe("ready");
    expect(second).toMatchObject({ width: 32, height: 24 });
    expect(native.callCount()).toBe(1);
  });

  it("evicts least-recently-used bytes when the cache budget is exceeded", async () => {
    const native = renderer();
    const service = ThumbnailServiceFactory.create({ renderer: native, maxCacheBytes: 6 });

    const narrow = request(1, { settings: { width: 32, height: 24 } });
    const wide = request(1, { settings: { width: 64, height: 24 } });
    await service.render(narrow);
    await service.render(wide);
    await service.render(narrow);

    expect(native.callCount()).toBe(3);
  });

  it("includes document identity, visual revision, settings and engine in the key", () => {
    const base = request(1);
    expect(ThumbnailCacheKey.build(base)).not.toBe(ThumbnailCacheKey.build(request(2)));
    expect(ThumbnailCacheKey.build(base)).not.toBe(ThumbnailCacheKey.build(request(1, { settings: { width: 64, height: 24 } })));
    expect(ThumbnailCacheKey.build(base)).not.toBe(ThumbnailCacheKey.build({ ...base, documentId: "document-2" }));
  });

  it("keeps metadata-only changes cacheable and invalidates visual changes", async () => {
    const native = renderer();
    const invalidate = vi.fn(() => Promise.resolve());

    const service = ThumbnailServiceFactory.create({
      renderer: native,
      thumbnails: { upsert: vi.fn(() => Promise.resolve()), invalidate },
    });

    await service.render(request(1));
    await service.invalidate("document-1", "metadata");
    await service.render(request(1));
    expect(native.callCount()).toBe(1);
    expect(invalidate).not.toHaveBeenCalled();

    await service.invalidate("document-1", "visual");
    await service.render(request(1));
    expect(native.callCount()).toBe(2);
    expect(invalidate.mock.calls).toEqual([["document-1"]]);
  });

  it("does not let a superseded native result overwrite a newer revision", async () => {
    const pending: Array<{
      input: RenderPngRequest;
      resolve: (result: RenderPngResult) => void;
    }> = [];

    const native = renderer((input) =>
      new Promise((resolve) => {
        pending.push({ input, resolve });
      })
    );

    const service = ThumbnailServiceFactory.create({ renderer: native });

    const stale = service.render(request(1));
    const fresh = service.render(request(2));
    expect(pending).toHaveLength(2);

    pending[0]!.resolve({ bytes: new Uint8Array([1]), width: 32, height: 24 });
    pending[1]!.resolve({ bytes: new Uint8Array([2]), width: 32, height: 24 });

    await expect(stale).resolves.toMatchObject({ status: "stale" });
    await expect(fresh).resolves.toMatchObject({ status: "ready" });
    expect((await fresh).status).toBe("ready");
  });

  it("returns a placeholder on renderer failure and never rejects the thumbnail job", async () => {
    const native = renderer(() => Promise.reject(new Error("unsupported static feature")));
    const service = ThumbnailServiceFactory.create({ renderer: native });

    await expect(service.render(request(1))).resolves.toMatchObject({
      status: "placeholder",
      warnings: [{ code: "render_failed" }],
    });
  });

  it("marks cancelled work stale", async () => {
    let resolve!: (result: RenderPngResult) => void;

    const native = renderer(() =>
      new Promise((complete) => {
        resolve = complete;
      })
    );

    const service = ThumbnailServiceFactory.create({ renderer: native });
    const pending = service.render(request(1));
    service.cancel("document-1");
    resolve({ bytes: new Uint8Array([1]), width: 32, height: 24 });

    await expect(pending).resolves.toMatchObject({ status: "stale" });
  });

  it("discards in-flight work and refuses new work after dispose", async () => {
    let resolve!: (result: RenderPngResult) => void;

    const native = renderer(() =>
      new Promise((complete) => {
        resolve = complete;
      })
    );

    const service = ThumbnailServiceFactory.create({ renderer: native });
    const pending = service.render(request(1));

    service.dispose();
    resolve({ bytes: new Uint8Array([1]), width: 32, height: 24 });

    await expect(pending).resolves.toMatchObject({ status: "stale" });

    await expect(service.render(request(1))).resolves.toMatchObject({
      status: "stale",
      warnings: [{ code: "cancelled" }],
    });

    expect(native.callCount()).toBe(1);
  });

  it("allows a cancelled cache key to be rendered again", async () => {
    const pending: Array<{
      resolve: (result: RenderPngResult) => void;
    }> = [];

    const native = renderer(() =>
      new Promise((resolve) => {
        pending.push({ resolve });
      })
    );

    const service = ThumbnailServiceFactory.create({ renderer: native });

    const stale = service.render(request(1));
    service.cancel("document-1");
    const fresh = service.render(request(1));

    expect(pending).toHaveLength(2);
    pending[0]!.resolve({ bytes: new Uint8Array([1]), width: 32, height: 24 });
    pending[1]!.resolve({ bytes: new Uint8Array([2]), width: 32, height: 24 });

    await expect(stale).resolves.toMatchObject({ status: "stale" });
    await expect(fresh).resolves.toMatchObject({ status: "ready" });
    expect(native.callCount()).toBe(2);
  });

  it("never forwards unsanitized SVG to the native renderer", async () => {
    const seen: RenderPngRequest[] = [];

    const native = renderer((input) => {
      seen.push(input);

      return Promise.resolve({
        bytes: new Uint8Array([137, 80, 78, 71]),
        width: input.width ?? 1,
        height: input.height ?? 1,
        revision: input.revision,
        warnings: [],
      });
    });

    const service = ThumbnailServiceFactory.create({ renderer: native });

    await expect(service.render(request(1, { sanitized: false }))).resolves.toMatchObject({
      status: "placeholder",
      warnings: [{ code: "render_failed" }],
    });

    await expect(service.render({ ...request(1), sanitized: undefined })).resolves.toMatchObject({
      status: "placeholder",
    });

    expect(seen).toHaveLength(0);
    expect(native.callCount()).toBe(0);
  });

  it("renders concurrent thumbnails with different settings side by side", async () => {
    const pending: Array<{
      input: RenderPngRequest;
      resolve: (result: RenderPngResult) => void;
    }> = [];

    const native = renderer((input) =>
      new Promise((resolve) => {
        pending.push({ input, resolve });
      })
    );

    const service = ThumbnailServiceFactory.create({ renderer: native });

    const small = service.render(request(1, { settings: { width: 32, height: 24 } }));
    const large = service.render(request(1, { settings: { width: 64, height: 48 } }));
    expect(pending).toHaveLength(2);

    pending[0]!.resolve({ bytes: new Uint8Array([1]), width: 32, height: 24 });
    pending[1]!.resolve({ bytes: new Uint8Array([2]), width: 64, height: 48 });

    await expect(small).resolves.toMatchObject({ status: "ready", width: 32, height: 24 });
    await expect(large).resolves.toMatchObject({ status: "ready", width: 64, height: 48 });
  });

  it("retries a failed revision without poisoning the cache", async () => {
    const failures = new Map<number, boolean>([[2, true]]);

    const native = renderer((input) =>
      failures.get(input.revision) === true ? Promise.reject(new Error("unsupported static feature")) : Promise.resolve({
        bytes: new Uint8Array([137, 80, 78, 71, input.revision ?? 0]),
        width: input.width ?? 1,
        height: input.height ?? 1,
        revision: input.revision,
        warnings: [],
      })
    );

    const service = ThumbnailServiceFactory.create({ renderer: native });

    await expect(service.render(request(1))).resolves.toMatchObject({ status: "ready" });
    await expect(service.render(request(2))).resolves.toMatchObject({ status: "placeholder" });

    failures.set(2, false);
    await expect(service.render(request(2))).resolves.toMatchObject({ status: "ready" });
    expect(native.callCount()).toBe(3);
  });

  it("treats a late older revision as stale without touching the renderer", async () => {
    const native = renderer();
    const service = ThumbnailServiceFactory.create({ renderer: native });

    await expect(service.render(request(2))).resolves.toMatchObject({ status: "ready" });
    await expect(service.render(request(1))).resolves.toMatchObject({ status: "stale" });
    expect(native.callCount()).toBe(1);
  });

  it("renders batches in input order with bounded fan-out", async () => {
    const native = renderer();
    const service = ThumbnailServiceFactory.create({ renderer: native });

    const outcomes = await service.renderMany([
      request(1, { documentId: "batch-1" }),
      request(1, { documentId: "batch-2" }),
      request(1, { documentId: "batch-3" }),
    ]);

    expect(outcomes).toHaveLength(3);
    expect(outcomes.map((outcome) => outcome.status)).toEqual(["ready", "ready", "ready"]);

    expect(outcomes.map((outcome) => outcome.cacheKey)).toEqual([
      ThumbnailCacheKey.build(request(1, { documentId: "batch-1" })),
      ThumbnailCacheKey.build(request(1, { documentId: "batch-2" })),
      ThumbnailCacheKey.build(request(1, { documentId: "batch-3" })),
    ]);

    await expect(service.renderMany([])).resolves.toEqual([]);
  });

  it("never exceeds four concurrent native renders in renderMany", async () => {
    let activeRenders = 0;
    let maximumActiveRenders = 0;
    const completions: Array<() => void> = [];

    const native = renderer((input) =>
      new Promise((resolve) => {
        activeRenders += 1;
        maximumActiveRenders = Math.max(maximumActiveRenders, activeRenders);

        completions.push(() => {
          activeRenders -= 1;

          resolve({
            bytes: new Uint8Array([input.revision ?? 0]),
            width: input.width ?? 1,
            height: input.height ?? 1,
          });
        });
      })
    );

    const service = ThumbnailServiceFactory.create({ renderer: native });
    const requests = Array.from({ length: 8 }, (_, index) => request(1, { documentId: `batch-${index}` }));

    const batch = service.renderMany(requests);
    expect(native.callCount()).toBe(4);
    expect(maximumActiveRenders).toBe(4);

    for (let completed = 0; completed < requests.length; completed += 1) {
      while (completions.length === 0) {
        await Promise.resolve();
      }

      completions.shift()!();
      await Promise.resolve();
    }

    const outcomes = await batch;
    expect(outcomes).toHaveLength(requests.length);
    expect(outcomes.every((outcome) => outcome.status === "ready")).toBe(true);
    expect(native.callCount()).toBe(requests.length);
    expect(maximumActiveRenders).toBe(4);
  });
});
