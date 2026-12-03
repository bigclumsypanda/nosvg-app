import { describe, expect, it } from "vitest";

import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import { DocumentStoreServiceFactory } from "@/Application/Documents/Store/DocumentStoreServiceFactory";
import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";
import type { SaveDocumentResult } from "@/Application/Ports/Interfaces/SaveDocumentResult";
import { DocumentIdFactory } from "@/Domain/Document/Models/DocumentIdFactory";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import { MOCK_ARTWORK, MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const PROJECT = "/srv/project";

function makeStore(overrides: {
  files?: Readonly<Record<string, string>>;
  projectRoots?: readonly string[];
} = {})
{
  const bridge = new MockNativeBridge({
    files: overrides.files,
    scopes: { projectRoots: overrides.projectRoots ?? [PROJECT] },
  });

  const service = DocumentStoreServiceFactory.create(bridge, {
    userSelectedFiles: [],
    userSelectedDirectories: [],
    projectRoots: overrides.projectRoots ?? [PROJECT],
  });

  return { bridge, service };
}

function snapshot(id: DocumentId, revision: number, overrides: Partial<DocumentSnapshot> = {}): DocumentSnapshot
{
  return {
    id,
    revision,
    manifest: MockDocumentStore.createManifest(),
    artwork: MOCK_ARTWORK,
    preview: null,
    references: {},
    ...overrides,
  };
}

function registeredSnapshot(service: ReturnType<typeof makeStore>["service"], id: DocumentId, revision: number)
{
  service.registerDocument(id, `${PROJECT}/doc.nosvg`, revision, null);

  return snapshot(id, revision);
}

function seededStore()
{
  return makeStore({
    files: {
      [`${PROJECT}/doc.nosvg`]: MockDocumentStore.encodeMock({
        manifest: MockDocumentStore.createManifest(),
        artwork: MOCK_ARTWORK,
      }),
    },
  });
}

describe("documentStoreService — application-layer path authorization", () => {
  it("rejects arbitrary absolute paths before reaching the native bridge", async () => {
    const { bridge, service } = makeStore();

    await expect(service.openDocument("/etc/passwd")).rejects.toMatchObject({
      code: "path.outside_scope",
    });

    expect(bridge.calls).not.toContain("openDocument");
  });

  it("rejects relative paths and traversal from document data", async () => {
    const { service } = makeStore();

    await expect(service.openDocument("../evil.nosvg")).rejects.toMatchObject({
      code: "path.outside_scope",
    });

    await expect(service.openDocument("icon.nosvg")).rejects.toMatchObject({
      code: "path.outside_scope",
    });
  });

  it("opens a validated document inside a known project root", async () => {
    const { bridge, service } = makeStore({
      files: {
        [`${PROJECT}/icon.nosvg`]: MockDocumentStore.encodeMock({
          manifest: MockDocumentStore.createManifest({ layers: { "layer-1": { name: "Layer 1" } } }),
          artwork: MOCK_ARTWORK,
        }),
      },
    });

    const opened = await service.openDocument(`${PROJECT}/icon.nosvg`);
    expect(opened.mode).toBe("read_write");
    expect(opened.document.manifest?.layers["layer-1"]).toMatchObject({ name: "Layer 1" });
    expect(bridge.calls).toContain("openDocument");
  });

  it("opens a dialog-picked file outside the project roots after pick", async () => {
    const outside = "/tmp/dialog-picked.nosvg";

    const { bridge, service } = makeStore({
      files: {
        [outside]: MockDocumentStore.encodeMock({
          manifest: MockDocumentStore.createManifest(),
          artwork: MOCK_ARTWORK,
        }),
      },
    });

    bridge.nextOpenPick = { path: outside };

    const picked = await service.pickOpenDocument();
    expect(picked).toMatchObject({ path: outside });

    const opened = await service.openDocument(outside);
    expect(opened.mode).toBe("read_write");
    expect(bridge.calls).toContain("openDocument");
  });
});

describe("documentStoreService — save revision semantics", () => {
  it("a failed save never marks a revision persisted and leaves the document unsaved", async () => {
    const { bridge, service } = makeStore();
    const id = DocumentIdFactory.create();
    registeredSnapshot(service, id, 4);
    bridge.nextSaveFailure = { stage: "before_replace" };

    const attempt = snapshot(id, 4, { artwork: MOCK_ARTWORK });
    await expect(service.saveDocument(attempt)).rejects.toThrow();
    const state = service.getSaveState(id);
    expect(state.status).toBe("save_failed");
    expect(state.persistedRevision).toBe(4);
    expect(state.savingRevision).toBeNull();
    expect(service.canonicalPath(id)).toBe(`${PROJECT}/doc.nosvg`);
  });

  it("success records exactly the revision that was written and returns clean", async () => {
    const { service } = makeStore();
    const id = DocumentIdFactory.create();
    registeredSnapshot(service, id, 5);

    const outcome = await service.saveDocument(snapshot(id, 5));
    expect(outcome.revision).toBe(5);
    expect(service.getSaveState(id)).toMatchObject({ status: "clean", persistedRevision: 5 });
  });

  it("rejects a native revision echo mismatch without marking anything persisted", async () => {
    const { service, resolveSave } = makeDeferredStore();
    const id = DocumentIdFactory.create();
    service.registerDocument(id, `${PROJECT}/doc.nosvg`, 5, null);

    const pending = service.saveDocument(snapshot(id, 5));

    resolveSave({
      path: `${PROJECT}/doc.nosvg`,
      revision: 6,
      sizeBytes: 42,
      fingerprint: {
        path: `${PROJECT}/doc.nosvg`,
        modifiedAt: "2026-09-04T00:00:00Z",
        sizeBytes: 42,
        sha256: "mock:6",
      },
    });

    await expect(pending).rejects.toThrow("echoed revision");
    expect(service.getSaveState(id)).toMatchObject({ status: "save_failed", persistedRevision: 5 });
  });

  it("edits during an in-flight save leave the document dirty with the captured revision persisted", async () => {
    const { service, resolveSave } = makeDeferredStore();
    const id = DocumentIdFactory.create();
    service.registerDocument(id, `${PROJECT}/doc.nosvg`, 5, null);
    service.noteEdit(id, 5);

    const pending = service.saveDocument(snapshot(id, 5));
    expect(service.getSaveState(id)).toMatchObject({ status: "saving", savingRevision: 5 });

    service.noteEdit(id, 6);

    resolveSave({
      path: `${PROJECT}/doc.nosvg`,
      revision: 5,
      sizeBytes: 42,
      fingerprint: {
        path: `${PROJECT}/doc.nosvg`,
        modifiedAt: "2026-09-04T00:00:00Z",
        sizeBytes: 42,
        sha256: "mock:5",
      },
    });

    const outcome = await pending;

    expect(outcome.revision).toBe(5);

    expect(service.getSaveState(id)).toMatchObject({
      status: "dirty",
      persistedRevision: 5,
    });
  });

  it("overlapping saves are rejected (no inconsistent revisions)", async () => {
    const { service, resolveSave } = makeDeferredStore();
    const id = DocumentIdFactory.create();
    service.registerDocument(id, `${PROJECT}/doc.nosvg`, 1, null);

    const first = service.saveDocument(snapshot(id, 2));
    await expect(service.saveDocument(snapshot(id, 3))).rejects.toThrow("already in progress");

    resolveSave({
      path: `${PROJECT}/doc.nosvg`,
      revision: 2,
      sizeBytes: 42,
      fingerprint: {
        path: `${PROJECT}/doc.nosvg`,
        modifiedAt: "2026-09-04T00:00:00Z",
        sizeBytes: 42,
        sha256: "mock:2",
      },
    });

    await first;
    expect(service.getSaveState(id)).toMatchObject({ status: "clean", persistedRevision: 2 });
  });
});

describe("documentStoreService — Save As", () => {
  it("succeeds and the picked path becomes the new canonical path only after the save", async () => {
    const { bridge, service } = makeStore();
    const id = DocumentIdFactory.create();
    service.registerDocument(id, `${PROJECT}/old.nosvg`, 2, null);
    bridge.nextSavePick = { path: `${PROJECT}/new.nosvg` };

    const outcome = await service.saveAsDocument(snapshot(id, 3));
    expect(outcome).not.toBeNull();
    expect(outcome?.path).toBe(`${PROJECT}/new.nosvg`);
    expect(service.canonicalPath(id)).toBe(`${PROJECT}/new.nosvg`);
    expect(service.getSaveState(id)).toMatchObject({ status: "clean", persistedRevision: 3 });
  });

  it("cancellation is not an error and leaves path + dirty state unchanged", async () => {
    const { bridge, service } = makeStore();
    const id = DocumentIdFactory.create();
    registeredSnapshot(service, id, 3);
    service.noteEdit(id, 4);
    bridge.nextSavePick = null;

    const outcome = await service.saveAsDocument(snapshot(id, 4));
    expect(outcome).toBeNull();
    expect(service.canonicalPath(id)).toBe(`${PROJECT}/doc.nosvg`);
    expect(service.getSaveState(id)).toMatchObject({ status: "dirty", persistedRevision: 3 });
  });

  it("a failed Save As does not change the canonical path", async () => {
    const { bridge, service } = makeStore();
    const id = DocumentIdFactory.create();
    registeredSnapshot(service, id, 1);
    bridge.nextSavePick = { path: `${PROJECT}/new.nosvg` };
    bridge.nextSaveFailure = { stage: "before_replace" };

    await expect(service.saveAsDocument(snapshot(id, 2))).rejects.toThrow();
    expect(service.canonicalPath(id)).toBe(`${PROJECT}/doc.nosvg`);
    expect(service.getSaveState(id)).toMatchObject({ status: "save_failed" });
  });

  it("overwrites an existing target when the user confirms via the dialog", async () => {
    const { bridge, service } = makeStore();
    const id = DocumentIdFactory.create();
    service.registerDocument(id, `${PROJECT}/a.nosvg`, 1, null);
    bridge.nextSavePick = { path: `${PROJECT}/existing.nosvg` };

    await service.saveAsDocument(snapshot(id, 1));
    const opened = await service.openDocument(`${PROJECT}/existing.nosvg`);
    expect(opened.mode).toBe("read_write");
    expect(opened.document.artwork).toContain("layer-1");
  });
});

describe("documentStoreService — injected commit failures keep the canonical file usable", () => {
  const STAGES = ["before_temp", "during_serialize", "before_replace"] as const;

  for (const stage of STAGES) {
    it(`stage ${stage}: save rejects and the previous canonical file stays readable`, async () => {
      const { bridge, service } = seededStore();
      const id = DocumentIdFactory.create();
      service.registerDocument(id, `${PROJECT}/doc.nosvg`, 1, null);
      bridge.nextSaveFailure = { stage };

      await expect(service.saveDocument(snapshot(id, 2))).rejects.toThrow();
      const reopened = await service.openDocument(`${PROJECT}/doc.nosvg`);
      expect(reopened.mode).toBe("read_write");
      expect(reopened.document.manifest?.document.name).toBe("Mock document");
    });
  }

  it("stage during_replace: the rename happened, the file is the complete new container, and the save is reported failed", async () => {
    const { bridge, service } = seededStore();
    const id = DocumentIdFactory.create();
    service.registerDocument(id, `${PROJECT}/doc.nosvg`, 1, null);
    bridge.nextSaveFailure = { stage: "during_replace" };

    await expect(service.saveDocument(snapshot(id, 2, { artwork: MOCK_ARTWORK }))).rejects.toThrow();
    expect(service.getSaveState(id)).toMatchObject({ status: "save_failed", persistedRevision: 1 });
    const reopened = await service.openDocument(`${PROJECT}/doc.nosvg`);
    expect(reopened.mode).toBe("read_write");
  });
});

describe("documentStoreService — permission / read-only / disk-full via the mocked native service", () => {
  it("permission-denied save failures surface as structured errors", async () => {
    const { bridge, service } = makeStore();
    const id = DocumentIdFactory.create();
    registeredSnapshot(service, id, 1);

    bridge.nextSaveFailure = {
      stage: "before_temp",
      error: new DocumentStoreError("save_io", "mock permission denied", {
        ioKind: "permission_denied",
      }),
    };

    const error = await service.saveDocument(snapshot(id, 2)).then(() => null, (caught: unknown) => caught);
    expect(error).toBeInstanceOf(DocumentStoreError);
    const documentError = error as DocumentStoreError;
    expect(documentError.kind).toBe("save_io");
    expect(documentError.ioKind).toBe("permission_denied");
    expect(service.getSaveState(id)).toMatchObject({ status: "save_failed", persistedRevision: 1 });
  });

  it("disk-full-like save failures keep the canonical file readable", async () => {
    const { bridge, service } = seededStore();
    const id = DocumentIdFactory.create();
    service.registerDocument(id, `${PROJECT}/doc.nosvg`, 1, null);

    bridge.nextSaveFailure = {
      stage: "before_temp",
      error: new DocumentStoreError("save_io", "no space left on device", {
        ioKind: "storage_full",
      }),
    };

    await expect(service.saveDocument(snapshot(id, 2))).rejects.toMatchObject({
      kind: "save_io",
      ioKind: "storage_full",
    });

    await expect(service.openDocument(`${PROJECT}/doc.nosvg`)).resolves.toMatchObject({
      mode: "read_write",
    });
  });
});

describe("documentStoreService — open failures never replace the current document", () => {
  it("an invalid archive is rejected without disturbing anything else", async () => {
    const { service } = makeStore({
      files: {
        [`${PROJECT}/broken.nosvg`]: "not a container",
      },
    });

    const id = DocumentIdFactory.create();
    registeredSnapshot(service, id, 1);
    await service.saveDocument(snapshot(id, 1));

    await expect(service.openDocument(`${PROJECT}/broken.nosvg`)).rejects.toBeInstanceOf(DocumentStoreError);

    expect(service.getSaveState(id)).toMatchObject({ status: "clean", persistedRevision: 1 });

    await expect(service.openDocument(`${PROJECT}/doc.nosvg`)).resolves.toMatchObject({
      mode: "read_write",
    });
  });

  it("an unknown future version opens read-only (never downgraded)", async () => {
    const { service } = makeStore({
      files: {
        [`${PROJECT}/future.nosvg`]: MockDocumentStore.encodeMock({
          manifest: MockDocumentStore.createManifest({ format: { id: "nosvg/document", version: 99 } }),
          artwork: MOCK_ARTWORK,
        }),
      },
    });

    const opened = await service.openDocument(`${PROJECT}/future.nosvg`);
    expect(opened.mode).toBe("read_only");
    expect(opened.document.manifest).toBeNull();
    expect(opened.document.warnings.some((w) => w.code === "format.future_read_only")).toBe(true);
  });
});

describe("documentStoreService — dirty/saving/saved transitions for UI", () => {
  it("tracks clean → dirty on edits and back to clean on save", async () => {
    const { service } = makeStore();
    const id = DocumentIdFactory.create();
    service.registerDocument(id, `${PROJECT}/doc.nosvg`, 3, null);
    expect(service.getSaveState(id)).toMatchObject({ status: "clean" });

    service.noteEdit(id, 4);
    expect(service.getSaveState(id)).toMatchObject({ status: "dirty" });

    await service.saveDocument(snapshot(id, 4));
    expect(service.getSaveState(id)).toMatchObject({ status: "clean", persistedRevision: 4 });
  });
});

function makeDeferredStore()
{
  let resolveSave!: (result: SaveDocumentResult) => void;
  let rejectSave!: (error: unknown) => void;

  const saveGate = new Promise<SaveDocumentResult>((resolve, reject) => {
    resolveSave = resolve;
    rejectSave = reject;
  });

  const inner = new MockNativeBridge({ scopes: { projectRoots: [PROJECT] } });

  const port: DocumentFilesPort = {
    pickOpenDocument: () => inner.pickOpenDocument(),
    pickSaveDocument: (options) => inner.pickSaveDocument(options),
    openDocument: (path) => inner.openDocument(path),
    saveDocument: () => saveGate,
  };

  const service = DocumentStoreServiceFactory.create(port, {
    userSelectedFiles: [],
    userSelectedDirectories: [],
    projectRoots: [PROJECT],
  });

  return { inner, service, resolveSave, rejectSave };
}
