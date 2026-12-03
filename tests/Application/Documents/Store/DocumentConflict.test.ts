import { describe, expect, it } from "vitest";

import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import type { SaveOutcome } from "@/Application/Documents/Interfaces/SaveOutcome";
import { DocumentStoreServiceFactory } from "@/Application/Documents/Store/DocumentStoreServiceFactory";
import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import { DocumentIdFactory } from "@/Domain/Document/Models/DocumentIdFactory";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import { MOCK_ARTWORK, MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const PROJECT = "/srv/project";

function makeSeededStore()
{
  const bridge = new MockNativeBridge({
    files: {
      [`${PROJECT}/doc.nosvg`]: MockDocumentStore.encodeMock({
        manifest: MockDocumentStore.createManifest(),
        artwork: MOCK_ARTWORK,
      }),
    },
    scopes: { projectRoots: [PROJECT] },
  });

  const service = DocumentStoreServiceFactory.create(bridge, {
    userSelectedFiles: [],
    userSelectedDirectories: [],
    projectRoots: [PROJECT],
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

async function openAndRegister(service: ReturnType<typeof makeSeededStore>["service"], id: DocumentId, revision: number): Promise<SaveOutcome | null>
{
  const opened = await service.openDocument(`${PROJECT}/doc.nosvg`);
  service.registerDocument(id, opened.path, revision, opened.fingerprint);

  return null;
}

async function saveError(promise: Promise<unknown>): Promise<unknown>
{
  try {
    await promise;

    return null;
  } catch (error) {
    return error;
  }
}

describe("document store — external modification conflict", () => {
  it("an external rewrite between load and save blocks the overwrite", async () => {
    const { bridge, service } = makeSeededStore();
    const id = DocumentIdFactory.create();
    await openAndRegister(service, id, 1);

    bridge.putFile(
      `${PROJECT}/doc.nosvg`,
      MockDocumentStore.encodeMock({
        manifest: MockDocumentStore.createManifest({ document: { name: "External edit" } }),
        artwork: MOCK_ARTWORK,
      }),
    );

    const error = await saveError(service.saveDocument(snapshot(id, 2)));
    expect(error).toBeInstanceOf(DocumentStoreError);
    const conflict = error as DocumentStoreError;
    expect(conflict.kind).toBe("external_conflict");
    expect(conflict.conflictSha256).toBeTruthy();

    expect(service.getSaveState(id)).toMatchObject({
      status: "save_failed",
      persistedRevision: 1,
    });

    const onDisk = await service.openDocument(`${PROJECT}/doc.nosvg`);
    expect(onDisk.document.manifest?.document.name).toBe("External edit");
  });

  it("conflict choice: cancel keeps the local unsaved state", async () => {
    const { bridge, service } = makeSeededStore();
    const id = DocumentIdFactory.create();
    await openAndRegister(service, id, 1);
    service.noteEdit(id, 2);

    bridge.putFile(
      `${PROJECT}/doc.nosvg`,
      MockDocumentStore.encodeMock({
        manifest: MockDocumentStore.createManifest({ document: { name: "External edit" } }),
        artwork: MOCK_ARTWORK,
      }),
    );

    const error = await saveError(service.saveDocument(snapshot(id, 2)));
    expect((error as DocumentStoreError).kind).toBe("external_conflict");

    expect(service.getSaveState(id)).toMatchObject({ status: "save_failed", persistedRevision: 1 });
    expect(service.canonicalPath(id)).toBe(`${PROJECT}/doc.nosvg`);
    expect(service.getFingerprint(id)).not.toBeNull();
  });

  it("conflict choice: reload the external file after clear confirmation", async () => {
    const { bridge, service } = makeSeededStore();
    const id = DocumentIdFactory.create();
    await openAndRegister(service, id, 1);

    bridge.putFile(
      `${PROJECT}/doc.nosvg`,
      MockDocumentStore.encodeMock({
        manifest: MockDocumentStore.createManifest({ document: { name: "External edit" } }),
        artwork: MOCK_ARTWORK,
      }),
    );

    await saveError(service.saveDocument(snapshot(id, 2)));

    const reloaded = await service.openDocument(`${PROJECT}/doc.nosvg`);
    expect(reloaded.document.manifest?.document.name).toBe("External edit");
    service.registerDocument(id, reloaded.path, 1, reloaded.fingerprint);

    const outcome = await service.saveDocument(snapshot(id, 1));
    expect(outcome.revision).toBe(1);
    expect(service.getSaveState(id)).toMatchObject({ status: "clean" });
  });

  it("conflict choice: save the local state to another path (Save As)", async () => {
    const { bridge, service } = makeSeededStore();
    const id = DocumentIdFactory.create();
    await openAndRegister(service, id, 1);

    bridge.putFile(
      `${PROJECT}/doc.nosvg`,
      MockDocumentStore.encodeMock({
        manifest: MockDocumentStore.createManifest({ document: { name: "External edit" } }),
        artwork: MOCK_ARTWORK,
      }),
    );

    await saveError(service.saveDocument(snapshot(id, 2)));

    bridge.nextSavePick = { path: `${PROJECT}/mine.nosvg` };
    const outcome = await service.saveAsDocument(snapshot(id, 2));
    expect(outcome).not.toBeNull();
    expect(service.canonicalPath(id)).toBe(`${PROJECT}/mine.nosvg`);

    const saved = await service.openDocument(`${PROJECT}/mine.nosvg`);
    expect(saved.document.artwork).toContain("layer-1");
    expect(service.getSaveState(id)).toMatchObject({ status: "clean", persistedRevision: 2 });
  });
});

describe("document store — fingerprint path binding", () => {
  it("a fingerprint from another path does not authorize the save", async () => {
    const { bridge } = makeSeededStore();
    const opened = await bridge.openDocument(`${PROJECT}/doc.nosvg`);
    const foreign = { ...opened.fingerprint, path: `${PROJECT}/other.nosvg` };

    await expect(bridge.saveDocument({
      path: `${PROJECT}/doc.nosvg`,
      revision: 2,
      manifest: MockDocumentStore.createManifest(),
      artwork: MOCK_ARTWORK,
      preview: null,
      references: {},
      expectedFingerprint: foreign,
    })).rejects.toMatchObject({ kind: "external_conflict" });
  });
});

describe("document store — deleted/moved canonical", () => {
  it("target-missing is reported and Save As preserves the work", async () => {
    const { bridge, service } = makeSeededStore();
    const id = DocumentIdFactory.create();
    await openAndRegister(service, id, 1);

    bridge.removeFile(`${PROJECT}/doc.nosvg`);

    const error = await saveError(service.saveDocument(snapshot(id, 3)));
    expect(error).toBeInstanceOf(DocumentStoreError);
    expect((error as DocumentStoreError).kind).toBe("target_missing");

    expect(service.getSaveState(id)).toMatchObject({ status: "save_failed", persistedRevision: 1 });
    bridge.nextSavePick = { path: `${PROJECT}/relocated.nosvg` };
    const outcome = await service.saveAsDocument(snapshot(id, 3));
    expect(outcome).not.toBeNull();
    expect(service.canonicalPath(id)).toBe(`${PROJECT}/relocated.nosvg`);

    const saved = await service.openDocument(`${PROJECT}/relocated.nosvg`);
    expect(saved.document.artwork).toContain("layer-1");
  });
});

describe("document store — fingerprint bookkeeping", () => {
  it("save records the committed fingerprint and a verified save succeeds", async () => {
    const { service } = makeSeededStore();
    const id = DocumentIdFactory.create();
    await openAndRegister(service, id, 1);

    const outcome = await service.saveDocument(snapshot(id, 2));
    expect(outcome.path).toBe(`${PROJECT}/doc.nosvg`);
    expect(service.getFingerprint(id)).not.toBeNull();
    await service.saveDocument(snapshot(id, 2));
    expect(service.getSaveState(id)).toMatchObject({ status: "clean" });
  });

  it("Save As to a new path does not apply the old canonical's fingerprint", async () => {
    const { bridge, service } = makeSeededStore();
    const id = DocumentIdFactory.create();
    await openAndRegister(service, id, 1);

    bridge.nextSavePick = { path: `${PROJECT}/brand-new.nosvg` };
    const outcome = await service.saveAsDocument(snapshot(id, 2));
    expect(outcome).not.toBeNull();
    expect(service.getFingerprint(id)?.path).toBe(`${PROJECT}/brand-new.nosvg`);
  });
});
