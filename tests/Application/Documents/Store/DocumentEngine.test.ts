import { describe, expect, it } from "vitest";

import { DocumentStoreServiceFactory } from "@/Application/Documents/Store/DocumentStoreServiceFactory";
import { DocumentIdFactory } from "@/Domain/Document/Models/DocumentIdFactory";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

const PROJECT = "/srv/project";

function makeSession()
{
  const bridge = new MockNativeBridge({
    files: {
      [`${PROJECT}/doc.nosvg`]: MockDocumentStore.encodeMock({
        manifest: fixtureManifest(),
        artwork: FIXTURE_ARTWORK,
      }),
    },
    scopes: { projectRoots: [PROJECT] },
  });

  const store = DocumentStoreServiceFactory.create(bridge, {
    userSelectedFiles: [],
    userSelectedDirectories: [],
    projectRoots: [PROJECT],
  });

  const id: DocumentId = DocumentIdFactory.create();

  const engine = new TransactionEngine({
    manifest: fixtureManifest(),
    artwork: FIXTURE_ARTWORK,
    preview: null,
    references: {},
  });

  return { bridge, store, id, engine };
}

async function openAndRegister(store: ReturnType<typeof makeSession>["store"], id: DocumentId): Promise<void>
{
  const opened = await store.openDocument(`${PROJECT}/doc.nosvg`);
  store.registerDocument(id, opened.path, 1, opened.fingerprint);
}

describe("transaction engine ↔ document store integration", () => {
  it("commits drive store dirty state and save persists the engine's canonical state", async () => {
    const { store, id, engine } = makeSession();
    await openAndRegister(store, id);

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        { type: "set_property", targetId: "wall-body", attribute: "fill", value: "#00ff00" },
      ],
    });

    store.noteEdit(id, engine.revision);
    expect(store.getSaveState(id)).toMatchObject({ status: "dirty", persistedRevision: 1 });

    const outcome = await store.saveDocument(engine.snapshot(id));
    expect(outcome.revision).toBe(2);
    expect(store.getSaveState(id)).toMatchObject({ status: "clean", persistedRevision: 2 });

    const reopened = await store.openDocument(`${PROJECT}/doc.nosvg`);
    expect(reopened.document.artwork).toContain('fill="#00ff00"');
    expect(reopened.document.manifest?.layers["wall-body"]).toBeDefined();
  });

  it("save captures revision N while edits continue to N+1: persisted N, still dirty", async () => {
    const { store, id, engine } = makeSession();
    await openAndRegister(store, id);

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [{ type: "set_locked", layerId: "door", locked: true }],
    });

    store.noteEdit(id, engine.revision);

    const pendingSave = store.saveDocument(engine.snapshot(id));

    engine.submit({
      source: "human",
      baseRevision: 2,
      operations: [
        { type: "set_property", targetId: "door-panel", attribute: "fill", value: "#222222" },
      ],
    });

    store.noteEdit(id, engine.revision);
    const outcome = await pendingSave;

    expect(outcome.revision).toBe(2);
    expect(store.getSaveState(id)).toMatchObject({ status: "dirty", persistedRevision: 2 });
    expect(engine.revision).toBe(3);
  });

  it("undo after a clean save bumps the revision and marks the document dirty", async () => {
    const { store, id, engine } = makeSession();
    await openAndRegister(store, id);

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        { type: "set_property", targetId: "wall-body", attribute: "fill", value: "#00ff00" },
      ],
    });

    store.noteEdit(id, engine.revision);
    await store.saveDocument(engine.snapshot(id));
    expect(store.getSaveState(id)).toMatchObject({ status: "clean" });

    engine.undo();
    store.noteEdit(id, engine.revision);
    expect(store.getSaveState(id)).toMatchObject({ status: "dirty", persistedRevision: 2 });
    expect(engine.artwork).not.toContain('fill="#00ff00"');
  });

  it("a stale AI commit never reaches the store", async () => {
    const { store, id, engine } = makeSession();
    await openAndRegister(store, id);

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [{ type: "set_locked", layerId: "door", locked: true }],
    });

    store.noteEdit(id, engine.revision);

    expect(() =>
      engine.submit({
        source: "ai",
        baseRevision: 1,
        operations: [{ type: "delete_subtree", targetId: "windows" }],
      })
    ).toThrow(/stale revision/);

    expect(engine.artwork).toContain('data-nosvg-id="windows"');
    expect(store.getSaveState(id)).toMatchObject({ status: "dirty", persistedRevision: 1 });
  });

  it("idempotent AI retries do not double-apply before a save", async () => {
    const { store, id, engine } = makeSession();
    await openAndRegister(store, id);

    const commit = {
      source: "ai" as const,
      baseRevision: 1,
      idempotencyId: "tool-42",
      operations: [
        {
          type: "replace_subtree" as const,
          targetId: "window-glass",
          subtreeXml: '<rect data-nosvg-id="window-glass" id="window-glass" width="20" height="20" fill="#a8d8ea"/>',
        },
      ],
    };

    engine.submit(commit);
    store.noteEdit(id, engine.revision);
    const replay = engine.submit(commit);
    expect(replay.deduplicated).toBe(true);
    store.noteEdit(id, engine.revision);

    await store.saveDocument(engine.snapshot(id));
    const reopened = await store.openDocument(`${PROJECT}/doc.nosvg`);
    expect(reopened.document.artwork).toContain('width="20"');
    expect(reopened.document.artwork).not.toContain('width="10"');
  });
});
