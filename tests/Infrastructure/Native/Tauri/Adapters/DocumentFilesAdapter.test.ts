import { describe, expect, it, vi } from "vitest";

import { MockDocumentStore } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));
vi.mock("@tauri-apps/api/webview", () => ({ getCurrentWebview: vi.fn() }));

import { DocumentFilesAdapter } from "@/Infrastructure/Native/Tauri/Adapters/DocumentFilesAdapter";

describe("document files adapter command contract", () => {
  it("maps the document picker to document.pick_open", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/tmp/picked.svg" });

    const adapter = DocumentFilesAdapter.create();
    await expect(adapter.pickOpenDocument()).resolves.toEqual({ path: "/tmp/picked.svg" });
    expect(invokeMock).toHaveBeenCalledWith("document.pick_open");
  });

  it("registers an indexed standalone document through the exact-file command", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/tmp/indexed.nosvg" });

    const adapter = DocumentFilesAdapter.create();

    await expect(adapter.registerKnownDocument("/tmp/indexed.nosvg")).resolves.toEqual({
      path: "/tmp/indexed.nosvg",
    });

    expect(invokeMock).toHaveBeenCalledWith("document.register_known", {
      request: { path: "/tmp/indexed.nosvg" },
    });
  });

  it("reveals a document through the narrow native command", async () => {
    invokeMock.mockResolvedValueOnce(undefined);

    const adapter = DocumentFilesAdapter.create();
    await expect(adapter.revealInFolder("/tmp/indexed.nosvg")).resolves.toBeUndefined();

    expect(invokeMock).toHaveBeenCalledWith("document.reveal_in_folder", {
      request: { path: "/tmp/indexed.nosvg" },
    });
  });

  it("maps document open to document.open with a typed request payload", async () => {
    invokeMock.mockResolvedValueOnce({
      path: "/tmp/picked.nosvg",
      mode: "read_write",
      document: {
        version: 1,
        manifest: MockDocumentStore.createManifest(),
        artwork: "<svg/>",
        preview: null,
        references: {},
        warnings: [],
      },
      fingerprint: {
        path: "/tmp/picked.nosvg",
        modifiedAt: "2026-09-04T00:00:00Z",
        sizeBytes: 6,
        sha256: "abc",
      },
    });

    const adapter = DocumentFilesAdapter.create();

    await expect(adapter.openDocument("/tmp/picked.nosvg")).resolves.toMatchObject({
      path: "/tmp/picked.nosvg",
      mode: "read_write",
      document: { artwork: "<svg/>", preview: null },
    });

    expect(invokeMock).toHaveBeenCalledWith("document.open", {
      request: { path: "/tmp/picked.nosvg" },
    });
  });

  it("maps document save to document.save with the full state payload", async () => {
    invokeMock.mockResolvedValueOnce({
      path: "/tmp/picked.nosvg",
      sizeBytes: 42,
      revision: 7,
      fingerprint: {
        path: "/tmp/picked.nosvg",
        modifiedAt: "2026-09-04T00:00:00Z",
        sizeBytes: 42,
        sha256: "abc",
      },
    });

    const adapter = DocumentFilesAdapter.create();

    await expect(adapter.saveDocument({
      path: "/tmp/picked.nosvg",
      revision: 7,
      manifest: MockDocumentStore.createManifest(),
      artwork: "<svg/>",
      preview: null,
      references: {},
      expectedFingerprint: null,
    })).resolves.toMatchObject({ sizeBytes: 42, revision: 7 });

    expect(invokeMock).toHaveBeenCalledWith("document.save", {
      request: {
        path: "/tmp/picked.nosvg",
        revision: 7,
        manifest: MockDocumentStore.createManifest(),
        artwork: "<svg/>",
        preview: null,
        references: {},
        expectedFingerprint: null,
      },
    });
  });

  it("maps clean SVG export to the standalone picker and safe-write commands", async () => {
    invokeMock.mockClear();

    invokeMock
      .mockResolvedValueOnce({ path: "/tmp/house.svg" })
      .mockResolvedValueOnce({ path: "/tmp/house.svg", sizeBytes: 42 });

    const adapter = DocumentFilesAdapter.create();
    await expect(adapter.pickSaveSvg({ suggestedName: "House.svg", suggestedDirectory: "/tmp" })).resolves.toEqual({ path: "/tmp/house.svg" });

    await expect(adapter.saveSvgDocument({
      path: "/tmp/house.svg",
      svg: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    })).resolves.toEqual({ path: "/tmp/house.svg", sizeBytes: 42 });

    expect(invokeMock).toHaveBeenNthCalledWith(1, "document.pick_save_svg", {
      request: { suggestedName: "House.svg", suggestedDirectory: "/tmp" },
    });

    expect(invokeMock).toHaveBeenNthCalledWith(2, "document.save_svg", {
      request: {
        path: "/tmp/house.svg",
        svg: '<svg xmlns="http://www.w3.org/2000/svg"/>',
      },
    });
  });

  it("converts a structured native security payload into a SecurityError", async () => {
    invokeMock.mockRejectedValueOnce({
      kind: "security",
      code: "path.outside_scope",
      message: "path resolved outside every allowed scope",
      operation: "document.open",
      detail: "/etc/passwd",
    });

    const adapter = DocumentFilesAdapter.create();

    await expect(adapter.openDocument("/etc/passwd")).rejects.toMatchObject({
      code: "path.outside_scope",
      operation: "document.open",
      detail: "/etc/passwd",
    });
  });

  it("maps a malformed document payload shape to a typed store error", async () => {
    invokeMock.mockResolvedValueOnce({
      path: "/tmp/picked.nosvg",
      mode: "read_write",
      document: {
        version: 1,
        manifest: MockDocumentStore.createManifest(),
        artwork: "<svg/>",
        preview: { not: "bytes" },
        references: {},
        warnings: [],
      },
    });

    const adapter = DocumentFilesAdapter.create();

    await expect(adapter.openDocument("/tmp/picked.nosvg")).rejects.toMatchObject({
      name: "DocumentStoreError",
      kind: "invalid_archive",
    });
  });

  it("sends layered bytes as base64 instead of JSON number arrays", async () => {
    invokeMock.mockClear();

    invokeMock
      .mockResolvedValueOnce({ path: "/tmp/house.psd" })
      .mockResolvedValueOnce({ path: "/tmp/house.psd", sizeBytes: 6 });

    const adapter = DocumentFilesAdapter.create();
    const bytes = new Uint8Array([0x38, 0x42, 0x50, 0x53, 0x00, 0x01]);
    await expect(adapter.pickSaveLayeredAsset("psd", { suggestedName: "House.psd" })).resolves.toEqual({ path: "/tmp/house.psd" });

    await expect(adapter.saveLayeredAsset({ path: "/tmp/house.psd", kind: "psd", bytes })).resolves.toEqual({
      path: "/tmp/house.psd",
      sizeBytes: 6,
    });

    const payload = invokeMock.mock.calls[1]?.[1] as { request: { path: string; kind: string; payload: unknown } };
    expect(typeof payload.request.payload).toBe("string");
    expect(Buffer.from(payload.request.payload as string, "base64")).toEqual(Buffer.from(bytes));

    expect(invokeMock).toHaveBeenNthCalledWith(1, "document.pick_save_layered_asset", {
      request: { kind: "psd", suggestedName: "House.psd", suggestedDirectory: null },
    });
  });

  it("sends PNG bytes as base64 instead of JSON number arrays", async () => {
    invokeMock.mockClear();
    invokeMock.mockResolvedValueOnce({ path: "/tmp/house.png", sizeBytes: 8 });

    const adapter = DocumentFilesAdapter.create();
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

    await expect(adapter.savePngDocument({ path: "/tmp/house.png", bytes })).resolves.toEqual({
      path: "/tmp/house.png",
      sizeBytes: 8,
    });

    expect(invokeMock.mock.calls[0]?.[0]).toBe("document.save_png");

    const payload = invokeMock.mock.calls[0]?.[1] as { request: { path: string; payload: unknown } };
    expect(payload.request.path).toBe("/tmp/house.png");
    expect(typeof payload.request.payload).toBe("string");
    expect(Buffer.from(payload.request.payload as string, "base64")).toEqual(Buffer.from(bytes));
  });
});
