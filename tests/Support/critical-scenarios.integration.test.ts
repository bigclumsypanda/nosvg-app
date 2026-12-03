// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { DocumentMutationToolFactory } from "@/Application/Agents/Tools/DocumentMutationToolFactory";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";
import { DocumentStoreServiceFactory } from "@/Application/Documents/Store/DocumentStoreServiceFactory";
import { SubtreeExtractionServiceFactory } from "@/Application/Documents/Subtree/SubtreeExtractionServiceFactory";
import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { DocumentIdFactory } from "@/Domain/Document/Models/DocumentIdFactory";
import { MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { EditorSessionFixtures } from "@test/EditorSessionFixtures";
import { FIXTURE_ARTWORK, fixtureDocumentState, fixtureManifest } from "@test/TransactionFixtures";

const PROJECT_ROOT = "/srv/project";
const DOCUMENT_PATH = `${PROJECT_ROOT}/house.nosvg`;

function createBridge(): MockNativeBridge
{
  const state = fixtureDocumentState();

  return new MockNativeBridge({
    files: {
      [DOCUMENT_PATH]: MockDocumentStore.encodeMock(state),
    },
    scopes: { projectRoots: [PROJECT_ROOT] },
  });
}

function createStore(bridge: MockNativeBridge)
{
  return DocumentStoreServiceFactory.create(bridge, {
    userSelectedFiles: [],
    userSelectedDirectories: [],
    projectRoots: [PROJECT_ROOT],
  });
}

async function openSession(bridge: MockNativeBridge)
{
  const store = createStore(bridge);
  const opened = await store.openDocument(DOCUMENT_PATH);

  const session = EditorSessionFixtures.fromOpened({
    documentId: DocumentIdFactory.create(),
    opened,
    store,
    project: null,
  });

  return { session, store };
}

function createMutationHandlers(engine: ReturnType<typeof EditorSessionFixtures.fromOpened>["engine"])
{
  return DocumentMutationToolFactory.create({
    engine,
    sanitizePreview: (svg, fragment) => {
      const result = SvgSanitizer.sanitize(svg, fragment ? { fragment: true } : {});

      return { svg: result.svg, warnings: result.warnings };
    },
  });
}

describe("critical NoSVG application scenarios", () => {
  it("round-trips semantic mutations through save and reopen, with one atomic undo step", async () => {
    const bridge = createBridge();
    const { session, store } = await openSession(bridge);
    const originalArtwork = session.engine.artwork;
    const originalManifest = structuredClone(session.engine.manifest);

    session.engine.submit({
      source: "human",
      baseRevision: session.engine.revision,
      operations: [
        { type: "set_parameter", layerId: "door", parameterId: "door-color", value: "#123456" },
        { type: "set_parameter", layerId: "door", parameterId: "door-opacity", value: 0.5 },
        { type: "set_locked", layerId: "door", locked: true },
      ],
    });

    expect(session.engine.revision).toBe(2);
    expect(session.engine.artwork).toContain('fill="#123456"');
    expect(session.engine.artwork).toContain('opacity="0.5"');
    session.engine.undo();
    expect(session.engine.artwork).toBe(originalArtwork);
    expect(session.engine.manifest).toEqual(originalManifest);
    session.engine.redo();

    const revisionBeforeSave = session.engine.revision;

    await expect(session.execute("save")).resolves.toMatchObject({
      revision: revisionBeforeSave,
    });

    expect(session.engine.revision).toBe(revisionBeforeSave);
    const reopened = await store.openDocument(DOCUMENT_PATH);
    expect(reopened.document.artwork).toBe(session.engine.artwork);
    expect(reopened.document.manifest).toEqual(session.engine.manifest);

    session.dispose();
  });

  it("rejects a stale AI mutation and does not replay a committed operation", async () => {
    const bridge = createBridge();
    const { session } = await openSession(bridge);
    const handlers = createMutationHandlers(session.engine);
    const context = { contextKey: "document:house/chat:test", isCurrent: () => true };

    const input = {
      operationId: "ai-door-color",
      baseRevision: 1,
      layerId: "door",
      parameter: "door-color",
      value: "#223344",
    };

    session.engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        { type: "set_property", targetId: "wall-body", attribute: "fill", value: "#111111" },
      ],
    });

    const stale = await handlers.set_layer_parameter!(input, context);
    expect(stale).toMatchObject({ ok: false, conflict: true });
    expect(session.engine.revision).toBe(2);
    expect(session.engine.artwork).not.toContain('fill="#223344"');

    const committedInput = { ...input, baseRevision: 2 };
    const committed = await handlers.set_layer_parameter!(committedInput, context);
    const retry = await handlers.set_layer_parameter!(committedInput, context);
    expect(committed).toMatchObject({ ok: true });
    expect(retry).toMatchObject({ ok: true, data: { deduplicated: true, revision: 3 } });
    expect(session.engine.revision).toBe(3);
    expect(session.engine.undoEntries()).toHaveLength(2);

    session.dispose();
  });

  it("keeps the previous canonical document usable after an injected save failure", async () => {
    const bridge = createBridge();
    const { session, store } = await openSession(bridge);
    const original = await store.openDocument(DOCUMENT_PATH);

    session.engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        { type: "set_property", targetId: "door-panel", attribute: "fill", value: "#000000" },
      ],
    });

    bridge.nextSaveFailure = { stage: "before_replace" };

    await expect(session.execute("save")).rejects.toThrow();
    const reopened = await store.openDocument(DOCUMENT_PATH);
    expect(reopened.document.artwork).toBe(original.document.artwork);
    expect(reopened.document.manifest).toEqual(original.document.manifest);
    expect(session.saveState.status).toBe("save_failed");

    session.dispose();
  });

  it("keeps hostile SVG out of trusted ingestion and extracts only the selected Door subtree", async () => {
    const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());
    const hostile = await ingest.ingestDocument('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="evil()"><script>evil()</script><rect width="10" onclick="evil()"/></svg>');
    expect(hostile.errors).toEqual([]);
    expect(hostile.svg).not.toMatch(/script|onload|onclick/i);

    const extracted = SubtreeExtractionServiceFactory.create().extract({ artwork: FIXTURE_ARTWORK, manifest: fixtureManifest(), revision: 7 }, { layerIds: ["door"], policy: "ai" });
    expect(extracted.layerIds).toEqual(["door"]);
    expect(extracted.svg).toContain('data-nosvg-id="door"');
    expect(extracted.svg).not.toContain('data-nosvg-id="windows"');
    expect(extracted.svg).not.toContain("House");
  });

  it("renames the project file without changing the open frame revision", async () => {
    const bridge = createBridge();
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const home = HomeServiceFactory.create(bridge, persistence);
    const project = home.projectFiles.createProject("House");
    const coordinator = home.projectFiles.coordinator();

    if (coordinator === null) {
      throw new Error("expected an open project");
    }

    const revision = coordinator.revision;
    const next = { ...coordinator.state, name: "Renamed house", updatedAt: new Date().toISOString() };
    coordinator.commitMetadata(next, "Rename project", "project.rename");

    expect(coordinator.revision).toBe(revision + 1);
    expect(coordinator.state.name).toBe("Renamed house");
    expect(coordinator.state.id).toBe(project.id);

    home.dispose();
    await persistence.close();
  });
});
