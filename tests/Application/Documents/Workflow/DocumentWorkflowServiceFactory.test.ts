// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { RecoveryServiceFactory } from "@/Application/Persistence/Recovery/RecoveryServiceFactory";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const PROJECT_PATH = "/srv/house.nosvg";

async function fixture()
{
  const bridge = new MockNativeBridge({
    files: {
      [PROJECT_PATH]: "project-container",
      "/tmp/import.svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180"/></svg>',
    },
  });

  bridge.projectFiles[PROJECT_PATH] = ProjectFileFactory.create({ name: "House", frameName: "House" });
  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();
  const service = HomeServiceFactory.create(bridge, persistence);

  return { bridge, persistence, service };
}

describe("document workflow orchestration", () => {
  it("requires explicit canvas settings and preserves them in a new project", async () => {
    const { persistence, service } = await fixture();

    expect(() => service.workflows.createNewDocument({ width: 0, height: 180, units: "px" })).toThrow("width");
    expect(() => service.workflows.createNewDocument({ width: 320.5, height: 180, units: "px" })).toThrow("width");
    expect(() => service.workflows.createNewDocument({ width: 320, height: 0.5, units: "px" })).toThrow("height");

    expect(() =>
      service.workflows.createNewDocument({
        width: 320,
        height: 180,
        units: "mm" as unknown as "px",
      })
    ).toThrow("pixels");

    const session = service.workflows.createNewDocument({ width: 320, height: 180, units: "px" });

    expect(session.engine.manifest.canvas.width).toBe(320);
    expect(session.engine.manifest.canvas.height).toBe(180);
    expect(session.engine.manifest.document.uuid).toBe(session.documentId);
    expect(Object.keys(session.engine.manifest.layers)).toEqual(["base"]);
    expect(session.engine.artwork).toContain('data-nosvg-id="base"');

    expect(SemanticTreeProjector.project(session.engine.treeState()).roots.map((node) => node.id)).toEqual([
      "base",
    ]);

    expect(session.metadata.project).not.toBeNull();
    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("schedules edited sessions for crash recovery", async () => {
    const bridge = new MockNativeBridge({});
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const recovery = RecoveryServiceFactory.create(bridge, { debounceMs: 50 });
    const service = HomeServiceFactory.create(bridge, persistence, recovery);
    const session = service.workflows.createNewDocument({ width: 100, height: 100, units: "px" });

    session.engine.submit({
      source: "human",
      baseRevision: session.engine.revision,
      operations: [{ type: "set_canvas", canvas: { width: 120, height: 100 } }],
    });

    await recovery.flushSnapshot(session.documentId);

    const scan = await recovery.scan();
    expect(scan.offers).toHaveLength(1);
    expect(scan.offers[0]?.record.documentId).toBe(session.documentId);
    expect(scan.offers[0]?.record.revision).toBe(session.engine.revision);
    expect(scan.offers[0]?.record.persistedRevision).toBe(1);

    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("opens a project path twice as one session and does not reopen the archive", async () => {
    const { bridge, persistence, service } = await fixture();
    const first = await service.workflows.openDocumentPath(PROJECT_PATH);
    const second = await service.workflows.openDocumentPath(PROJECT_PATH);

    expect(second).toBe(first);
    expect(bridge.calls.filter((call) => call === "openProjectFile")).toHaveLength(1);
    first.dispose();
    service.dispose();
    await persistence.close();
  });

  it("waits out persistence init on a cold-start open instead of failing it", async () => {
    const bridge = new MockNativeBridge({ files: { [PROJECT_PATH]: "project-container" } });
    bridge.projectFiles[PROJECT_PATH] = ProjectFileFactory.create({ name: "House", frameName: "House" });
    const persistence = DatabaseServiceFactory.create(bridge);
    const service = HomeServiceFactory.create(bridge, persistence);
    expect(persistence.state.kind).toBe("unavailable");

    const session = await service.workflows.openDocumentPath(PROJECT_PATH);

    expect(persistence.state.kind).toBe("ready");
    expect(session.engine.manifest.document.name).toBe("House");
    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("routes a multi-file drop deterministically and never opens every file", async () => {
    const { bridge, persistence, service } = await fixture();

    const outcome = await service.workflows.handleDrop({
      inputs: [
        { path: PROJECT_PATH, name: "house.nosvg" },
        { path: "/tmp/import.svg", name: "import.svg" },
        { name: "notes.txt" },
      ],
      target: "workspace",
    });

    expect(outcome.action).toBe("opened");
    expect(outcome.session).not.toBeNull();
    expect(outcome.queuedNames).toEqual(["import.svg"]);
    expect(outcome.unsupportedNames).toEqual(["notes.txt"]);
    expect(bridge.calls.filter((call) => call === "openProjectFile")).toHaveLength(1);
    outcome.session?.dispose();
    service.dispose();
    await persistence.close();
  });

  it("hands SVG drops to the sanitizer-backed import flow and indexes only after save", async () => {
    const { bridge, persistence, service } = await fixture();
    const source = bridge.readFile("/tmp/import.svg");
    const session = await service.workflows.importSvgContent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><script>alert(1)</script><rect/></svg>', "import.svg");

    expect(session.engine.manifest.canvas.width).toBe(320);
    expect(Object.keys(session.engine.manifest.layers)).toEqual(["imported-artwork", "base"]);
    expect(session.engine.artwork).not.toContain("script");
    expect(session.engine.preview).not.toBeNull();
    expect(session.metadata.project).not.toBeNull();
    expect(session.metadata.importSummary?.warnings).toEqual(["removed active element <script>"]);
    expect(await persistence.documents.findByPath("/tmp/import.svg")).toBeNull();

    bridge.nextProjectPick = { path: "/srv/imported.nosvg" };
    await session.saveAs();
    expect(await persistence.documents.findByPath("/srv/imported.nosvg")).not.toBeNull();
    expect(bridge.readFile("/tmp/import.svg")).toBe(source);
    const reopened = await service.workflows.openDocumentPath("/srv/imported.nosvg");
    expect(Object.keys(reopened.engine.manifest.layers)).toEqual(["imported-artwork", "base"]);
    expect(reopened.engine.artwork).toContain('data-nosvg-id="imported-artwork"');
    reopened.dispose();
    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("normalizes a layerless SVG import without changing authored content", async () => {
    const { persistence, service } = await fixture();

    const session = await service.workflows.importSvgContent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 30 40"><defs><linearGradient id="paint"/></defs><title>Empty</title></svg>',
      "empty.svg",
    );

    expect(Object.keys(session.engine.manifest.layers)).toEqual(["base"]);
    expect(session.engine.artwork).toContain('<defs><linearGradient id="paint"/></defs>');
    expect(session.engine.artwork).toContain("<title>Empty</title>");
    expect(session.engine.artwork).toContain('data-nosvg-id="base"');
    expect(session.metadata.importSummary?.materialChanges).toBe(true);
    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("normalizes frame artwork without a Base root in memory", async () => {
    const bridge = new MockNativeBridge({ files: { "/srv/legacy.nosvg": "project-container" } });
    const stored = ProjectFileFactory.create({ name: "Legacy", frameName: "Legacy" });
    const frame = stored.frames[0];

    if (frame === undefined) {
      throw new Error("expected one frame");
    }

    bridge.projectFiles["/srv/legacy.nosvg"] = {
      ...stored,
      frames: [{ ...frame, content: { ...frame.content, artwork: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>' } }],
    };

    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    const session = await service.workflows.openDocumentPath("/srv/legacy.nosvg");

    expect(session.saveState.status).toBe("clean");
    expect(Object.keys(session.engine.manifest.layers)).toEqual(["base"]);
    expect(session.engine.artwork).toContain('data-nosvg-id="base"');
    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("exports a captured revision without changing the editable frame state", async () => {
    const { bridge, persistence, service } = await fixture();
    const session = await service.workflows.openDocumentPath(PROJECT_PATH);
    const revision = session.engine.revision;
    const path = session.path;
    bridge.nextSvgSavePick = { path: "/srv/house.svg" };

    const result = await service.workflows.exportSvgDocument(session);

    expect(result.status).toBe("exported");
    expect(result.revision).toBe(revision);
    expect(session.engine.revision).toBe(revision);
    expect(session.path).toBe(path);
    expect(session.saveState.status).toBe("clean");
    expect(bridge.readFile("/srv/house.svg")).not.toContain("data-nosvg-");

    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("names the exported file after the frame the caller picked", async () => {
    const { bridge, persistence, service } = await fixture();
    const session = await service.workflows.openDocumentPath(PROJECT_PATH);
    bridge.nextSvgSavePick = { path: "/srv/bike.svg" };

    await service.workflows.exportSvgDocument(session, { suggestedName: "Bike" });

    expect(bridge.lastSvgSaveOptions?.suggestedName).toBe("Bike.svg");

    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("falls back to the document name when no name is suggested", async () => {
    const { bridge, persistence, service } = await fixture();
    const session = await service.workflows.openDocumentPath(PROJECT_PATH);
    bridge.nextSvgSavePick = { path: "/srv/house.svg" };

    await service.workflows.exportSvgDocument(session);

    expect(bridge.lastSvgSaveOptions?.suggestedName).toContain(session.title);

    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("routes a picked SVG through the same import service without opening the source", async () => {
    const { bridge, persistence, service } = await fixture();
    bridge.nextOpenPick = { path: "/tmp/import.svg" };

    const session = await service.workflows.pickAndOpenDocument();

    expect(session?.metadata.importSummary?.managedLayerCount).toBe(1);
    expect(session?.path).toMatch(/^\/mock\/Documents\/NoSVG\//);
    expect(bridge.calls).toContain("readSvgDocument");
    expect(bridge.calls).toContain("renderPng");
    expect(bridge.calls).not.toContain("openProjectFile");
    session?.dispose();
    service.dispose();
    await persistence.close();
  });

  it("opens a dropped project file on the project target directly", async () => {
    const { persistence, service } = await fixture();

    const outcome = await service.workflows.handleDrop({
      inputs: [{ path: PROJECT_PATH, name: "house.nosvg" }],
      target: "project",
    });

    expect(outcome.action).toBe("opened");
    expect(outcome.session?.metadata.project).not.toBeNull();
    outcome.session?.dispose();
    service.dispose();
    await persistence.close();
  });

  it("imports a dropped SVG into a new project", async () => {
    const { persistence, service } = await fixture();

    const outcome = await service.workflows.handleDrop({
      inputs: [
        {
          name: "project-art.svg",
          content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><rect width="40" height="20"/></svg>',
        },
      ],
      target: "editor",
    });

    expect(outcome.action).toBe("imported");
    expect(outcome.session?.metadata.project).not.toBeNull();
    outcome.session?.dispose();
    service.dispose();
    await persistence.close();
  });

  it("surfaces wrong-target reference images instead of dropping them silently", async () => {
    const { persistence, service } = await fixture();

    const outcome = await service.workflows.handleDrop({
      inputs: [{ name: "reference.webp" }],
      target: "workspace",
    });

    expect(outcome.action).toBe("none");
    expect(outcome.unsupportedNames).toEqual(["reference.webp"]);
    service.dispose();
    await persistence.close();
  });

  it("treats native dialog cancellation as a normal null outcome", async () => {
    const { bridge, persistence, service } = await fixture();
    bridge.nextOpenPick = null;
    await expect(service.workflows.pickAndOpenDocument()).resolves.toBeNull();

    const session = service.workflows.createNewDocument({ width: 50, height: 50, units: "px" });

    session.engine.submit({
      source: "human",
      baseRevision: session.engine.revision,
      operations: [{ type: "set_canvas", canvas: { width: 60, height: 50 } }],
    });

    bridge.nextProjectPick = null;
    await expect(session.saveAs()).resolves.toBeNull();
    expect(session.saveState.status).toBe("dirty");
    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("keeps a new project in the library, so Save writes there without asking for a place", async () => {
    const { bridge, persistence, service } = await fixture();
    const session = service.workflows.createNewDocument({ width: 60, height: 40, units: "px" });
    await service.projectFiles.flushAutosave();

    session.engine.submit({
      source: "human",
      baseRevision: session.engine.revision,
      operations: [{ type: "set_canvas", canvas: { width: 70, height: 40 } }],
    });

    bridge.nextProjectPick = null;
    const outcome = await service.workflows.saveDocument(session);

    expect(outcome?.path).toBe("/mock/Documents/NoSVG/Untitled asset.nosvg");
    expect(bridge.calls).not.toContain("pickSaveProjectFile");
    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("keeps dirty state and canonical path when save fails after picking a path", async () => {
    const { bridge, persistence, service } = await fixture();
    const session = await service.workflows.openDocumentPath(PROJECT_PATH);

    session.engine.submit({
      source: "human",
      baseRevision: session.engine.revision,
      operations: [{ type: "set_canvas", canvas: { width: 400, height: 300 } }],
    });

    bridge.nextSaveFailure = { stage: "before_replace" };
    await expect(session.execute("save")).rejects.toThrow();
    expect(session.saveState.status).toBe("save_failed");
    expect(session.path).toBe(PROJECT_PATH);
    session.dispose();
    service.dispose();
    await persistence.close();
  });

  it("stops generation before save on dirty close and preserves order", async () => {
    const { bridge, persistence, service } = await fixture();
    const session = service.workflows.createNewDocument({ width: 80, height: 80, units: "px" });
    const order: string[] = [];
    bridge.nextProjectPick = { path: "/srv/ordered.nosvg" };

    const closed = await service.workflows.closeDocument(session, "save", () => {
      order.push("stop");

      return Promise.resolve();
    });

    order.push("closed");
    expect(closed).toBe(true);
    expect(order).toEqual(["stop", "closed"]);
    expect(session.disposed).toBe(true);
    service.dispose();
    await persistence.close();
  });

  it("honors cancel and discard decisions for dirty close", async () => {
    const { persistence, service } = await fixture();
    const session = service.workflows.createNewDocument({ width: 100, height: 100, units: "px" });

    session.engine.submit({
      source: "human",
      baseRevision: session.engine.revision,
      operations: [{ type: "set_canvas", canvas: { width: 200, height: 100 } }],
    });

    await expect(service.workflows.closeDocument(session, "cancel")).resolves.toBe(false);
    expect(session.disposed).toBe(false);
    await expect(service.workflows.closeDocument(session, "discard")).resolves.toBe(true);
    expect(session.disposed).toBe(true);
    service.dispose();
    await persistence.close();
  });

  it("does not stop an active generation when close is canceled", async () => {
    const { persistence, service } = await fixture();
    const session = service.workflows.createNewDocument({ width: 100, height: 100, units: "px" });
    let stopCount = 0;

    await expect(service.workflows.closeDocument(session, "cancel", () => {
      stopCount += 1;

      return Promise.resolve();
    })).resolves.toBe(false);

    expect(stopCount).toBe(0);

    await expect(service.workflows.closeDocument(session, "discard", () => {
      stopCount += 1;

      return Promise.resolve();
    })).resolves.toBe(true);

    expect(stopCount).toBe(1);
    service.dispose();
    await persistence.close();
  });

  it("reveals existing project files and rejects missing ones", async () => {
    const { persistence, service } = await fixture();
    await expect(service.workflows.revealDocument(PROJECT_PATH)).resolves.toBeUndefined();
    await expect(service.workflows.revealDocument("/tmp/gone.nosvg")).rejects.toThrow();
    service.dispose();
    await persistence.close();
  });
});
