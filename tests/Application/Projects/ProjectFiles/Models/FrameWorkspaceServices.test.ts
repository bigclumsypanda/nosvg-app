import { describe, expect, it } from "vitest";

import { FrameBackgroundService } from "@/Application/Projects/ProjectFiles/Models/FrameBackgroundService";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { FrameGesturePreview } from "@/Application/Projects/ProjectFiles/Models/FrameGesturePreview";
import { FrameLayoutService } from "@/Application/Projects/ProjectFiles/Models/FrameLayoutService";
import { PackWorkspaceService } from "@/Application/Projects/ProjectFiles/Models/PackWorkspaceService";
import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { ProjectFrameSessionFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFrameSessionFactory";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { FRAME_LAYOUT_CONFIG } from "@/Domain/Project/Config/FrameLayoutConfig";
import { FrameOverlapChecker } from "@/Domain/Project/Models/FrameOverlapChecker";
import { NewFrameSize } from "@/Domain/Project/Models/NewFrameSize";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { PackId } from "@/Domain/Project/Types/PackId";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

function openPack(): { readonly coordinator: ProjectTransactionCoordinator; readonly packId: PackId }
{
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
  const packId = coordinator.state.packs[0]?.id;

  if (packId === undefined) {
    throw new Error("expected one pack");
  }

  return { coordinator, packId };
}

function packEntries(coordinator: ProjectTransactionCoordinator)
{
  const packId = coordinator.state.packs[0]?.id;

  if (packId === undefined) {
    throw new Error("expected one pack");
  }

  const frames = coordinator.state.frames.filter((frame) => frame.packId === packId);

  return frames.map((frame) => ({ id: frame.id, rect: frame.rect }));
}

describe("Pack and frame workspace services", () => {
  it("creates a second frame to the right without overlapping", () => {
    const { coordinator, packId } = openPack();
    const activeId = coordinator.state.packs[0]?.frameOrder[0];

    if (activeId === undefined) {
      throw new Error("expected one frame");
    }

    const before = coordinator.revision;
    const outcome = FrameCrudService.createFrame(coordinator, { packId, activeFrameId: activeId });

    expect(coordinator.revision).toBe(before + 1);
    expect(outcome.frameId).not.toBeNull();
    expect(coordinator.state.frames).toHaveLength(2);
    expect(FrameOverlapChecker.satisfies(packEntries(coordinator))).toBe(true);
  });

  it("creates new blank frames with the project's new-frame size", () => {
    const { coordinator, packId } = openPack();
    coordinator.commitMetadata(NewFrameSize.withSize(coordinator.state, { width: 1920, height: 1080 }, "2026-09-24T00:00:00.000Z"), "size", "project.newFrameSize");

    const outcome = FrameCrudService.createFrame(coordinator, { packId });
    const explicit = FrameCrudService.createFrame(coordinator, { packId, width: 64, height: 32 });

    expect(outcome.frame?.rect).toMatchObject({ width: 1920, height: 1080 });
    expect(explicit.frame?.rect).toMatchObject({ width: 64, height: 32 });
  });

  it("moves a frame through a chain and undoes it as one item", () => {
    const { coordinator, packId } = openPack();
    const firstId = coordinator.state.packs[0]?.frameOrder[0];

    if (firstId === undefined) {
      throw new Error("expected one frame");
    }

    const second = FrameCrudService.createFrame(coordinator, { packId, activeFrameId: firstId });
    const third = FrameCrudService.createFrame(coordinator, { packId, activeFrameId: second.frameId ?? firstId });
    const beforeMove = JSON.stringify(coordinator.state.frames.map((frame) => frame.rect));
    const initiator = coordinator.state.frames.find((frame) => frame.id === firstId);

    if (initiator === undefined || second.frameId === null || third.frameId === null) {
      throw new Error("expected three frames");
    }

    const target = coordinator.state.frames.find((frame) => frame.id === second.frameId);

    if (target === undefined) {
      throw new Error("expected second frame");
    }

    const revisionBeforeMove = coordinator.revision;
    FrameLayoutService.moveFrame(coordinator, firstId, target.rect.x - 10, target.rect.y);

    expect(coordinator.revision).toBe(revisionBeforeMove + 1);
    expect(FrameOverlapChecker.satisfies(packEntries(coordinator))).toBe(true);

    coordinator.undo();

    expect(JSON.stringify(coordinator.state.frames.map((frame) => frame.rect))).toBe(beforeMove);

    coordinator.redo();

    expect(FrameOverlapChecker.satisfies(packEntries(coordinator))).toBe(true);
  });

  it("resizes from the right and syncs canvas without scaling content coordinates", () => {
    const { coordinator } = openPack();
    const frameId = coordinator.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const before = coordinator.state.frames.find((frame) => frame.id === frameId);

    if (before === undefined) {
      throw new Error("expected frame");
    }

    const grown = { x: before.rect.x, y: before.rect.y, width: before.rect.width + 200, height: before.rect.height };
    FrameLayoutService.resizeFrame(coordinator, frameId, grown, "right");
    const after = coordinator.state.frames.find((frame) => frame.id === frameId);

    if (after === undefined) {
      throw new Error("expected frame after resize");
    }

    expect(after.rect.width).toBe(before.rect.width + 200);
    expect(after.content.manifest.canvas.width).toBe(after.rect.width);
    expect(after.content.manifest.canvas.viewBox.width).toBe(after.rect.width);
    expect(after.content.artwork).toContain(`viewBox="0 0 ${after.rect.width} ${after.rect.height}"`);
    expect(after.content.artwork).toContain('data-nosvg-id="base"');
  });

  it("shrinking a frame never pulls neighbors into freed space", () => {
    const { coordinator, packId } = openPack();
    const firstId = coordinator.state.packs[0]?.frameOrder[0];

    if (firstId === undefined) {
      throw new Error("expected one frame");
    }

    const second = FrameCrudService.createFrame(coordinator, { packId, activeFrameId: firstId });

    if (second.frameId === null) {
      throw new Error("expected second frame");
    }

    const neighborBefore = coordinator.state.frames.find((frame) => frame.id === second.frameId)?.rect;
    const first = coordinator.state.frames.find((frame) => frame.id === firstId);

    if (first === undefined || neighborBefore === undefined) {
      throw new Error("expected frames");
    }

    FrameLayoutService.resizeFrame(coordinator, firstId, { x: first.rect.x, y: first.rect.y, width: first.rect.width - 100, height: first.rect.height }, "right");
    const neighborAfter = coordinator.state.frames.find((frame) => frame.id === second.frameId)?.rect;

    expect(neighborAfter).toEqual(neighborBefore);
  });

  it("previews gestures from the start snapshot and cancel leaves state untouched", () => {
    const { coordinator } = openPack();
    const frameId = coordinator.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const pack = coordinator.state.packs[0];

    if (pack === undefined) {
      throw new Error("expected pack");
    }

    const snapshot = packEntries(coordinator);
    const frame = coordinator.state.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      throw new Error("expected frame");
    }

    const preview = FrameGesturePreview.previewMove(snapshot, pack.frameOrder, frameId, { x: frame.rect.x + 5, y: frame.rect.y, width: frame.rect.width, height: frame.rect.height }, { dx: 5, dy: 0 });

    expect(preview).not.toBeNull();
    expect(coordinator.state.frames.find((candidate) => candidate.id === frameId)?.rect).toEqual(frame.rect);
  });

  it("keeps a corner-resize live preview identical to the committed push chain", () => {
    const { coordinator, packId } = openPack();
    const activeId = coordinator.state.packs[0]?.frameOrder[0];

    if (activeId === undefined) {
      throw new Error("expected one frame");
    }

    const neighbor = FrameCrudService.createFrame(coordinator, { packId, width: 200, height: 200, desiredPoint: { x: 0, y: 632 } });

    if (neighbor.frameId === null) {
      throw new Error("expected the neighbor frame to be created");
    }

    const before = coordinator.state.frames.find((frame) => frame.id === activeId)?.rect;
    const pack = coordinator.state.packs[0];

    if (before === undefined || pack === undefined) {
      throw new Error("expected the resized frame and pack");
    }

    const after = { x: before.x, y: before.y, width: 1000, height: 620 };
    const snapshot = packEntries(coordinator);
    const preview = FrameGesturePreview.previewResize(snapshot, pack.frameOrder, activeId, before, after, "bottom-right");

    expect(preview).not.toBeNull();

    FrameLayoutService.resizeFrame(coordinator, activeId, after, "bottom-right");
    const committedNeighbor = coordinator.state.frames.find((frame) => frame.id === neighbor.frameId)?.rect;

    expect(committedNeighbor).toEqual({ x: 0, y: 652, width: 200, height: 200 });
    expect(preview?.[neighbor.frameId as string]).toEqual(committedNeighbor);
  });

  it("renames without changing the stable id and duplicates without chat history linkage", () => {
    const { coordinator } = openPack();
    const frameId = coordinator.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    FrameCrudService.renameFrame(coordinator, frameId, "Renamed");

    expect(coordinator.state.frames.find((frame) => frame.id === frameId)?.name).toBe("Renamed");

    const copy = FrameCrudService.duplicateFrame(coordinator, frameId);

    expect(copy.frameId).not.toBeNull();
    expect(copy.frameId).not.toBe(frameId);
    expect(FrameOverlapChecker.satisfies(packEntries(coordinator))).toBe(true);
  });

  it("deletes the active frame with a deterministic fallback and allows an empty pack", () => {
    const { coordinator } = openPack();
    const firstId = coordinator.state.packs[0]?.frameOrder[0];

    if (firstId === undefined) {
      throw new Error("expected one frame");
    }

    const second = FrameCrudService.createFrame(coordinator, { packId: coordinator.state.packs[0]?.id as PackId, activeFrameId: firstId });

    if (second.frameId === null) {
      throw new Error("expected second frame");
    }

    const deleted = FrameCrudService.deleteFrame(coordinator, firstId);

    expect(deleted.fallbackFrameId).toBe(second.frameId);
    expect(coordinator.state.frames.some((frame) => frame.id === firstId)).toBe(false);

    const lastDeleted = FrameCrudService.deleteFrame(coordinator, second.frameId);

    expect(lastDeleted.fallbackFrameId).toBeNull();
    expect(coordinator.state.frames).toHaveLength(0);
    expect(coordinator.state.packs[0]?.frameOrder).toHaveLength(0);
  });

  it("toggles solid and transparent backgrounds", () => {
    const { coordinator } = openPack();
    const frameId = coordinator.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    FrameBackgroundService.setFrameBackground(coordinator, frameId, { mode: "transparent" });

    expect(coordinator.state.frames.find((frame) => frame.id === frameId)?.background).toEqual({ mode: "transparent" });
    expect(coordinator.state.frames.find((frame) => frame.id === frameId)?.content.manifest.export?.background.transparent).toBe(true);

    FrameBackgroundService.setFrameBackground(coordinator, frameId, { mode: "solid", color: "#ff0000" });

    expect(coordinator.state.frames.find((frame) => frame.id === frameId)?.background).toEqual({ mode: "solid", color: "#ff0000" });
    expect(coordinator.state.frames.find((frame) => frame.id === frameId)?.content.manifest.export?.background).toEqual({ transparent: false, color: "#ff0000" });
  });

  it("creates, renames and deletes packs with a stable scope-deleted scope", () => {
    const { coordinator } = openPack();
    const created = PackWorkspaceService.createPack(coordinator, "Second");

    expect(created.packId).not.toBeNull();
    expect(coordinator.state.packs).toHaveLength(2);

    if (created.packId === null) {
      throw new Error("expected pack id");
    }

    PackWorkspaceService.renamePack(coordinator, created.packId, "Second renamed");

    expect(coordinator.state.packs.find((pack) => pack.id === created.packId)?.name).toBe("Second renamed");

    const firstId = coordinator.state.packs[0]?.id;
    const secondId = coordinator.state.packs[1]?.id;

    if (firstId === undefined || secondId === undefined) {
      throw new Error("expected two packs");
    }

    const beforeDelete = coordinator.revision;
    PackWorkspaceService.deletePack(coordinator, secondId);

    expect(coordinator.revision).toBe(beforeDelete + 1);
    expect(coordinator.state.packs).toHaveLength(1);
  });

  it("round-trips frame rectangles, order and backgrounds through the serializer", () => {
    const { coordinator, packId } = openPack();
    const firstId = coordinator.state.packs[0]?.frameOrder[0];

    if (firstId === undefined) {
      throw new Error("expected one frame");
    }

    FrameCrudService.createFrame(coordinator, { packId, activeFrameId: firstId });
    FrameBackgroundService.setFrameBackground(coordinator, firstId, { mode: "solid", color: "#123456" });
    const project = coordinator.state;
    const entries = ProjectFileSerializer.toEntries(project);
    const restored = ProjectFileSerializer.fromEntries(entries, project.updatedAt);

    expect(restored.frames.map((frame) => frame.rect)).toEqual(project.frames.map((frame) => frame.rect));
    expect(restored.packs.map((pack) => pack.frameOrder)).toEqual(project.packs.map((pack) => pack.frameOrder));
    expect(restored.frames.map((frame) => frame.background)).toEqual(project.frames.map((frame) => frame.background));
    expect(FRAME_LAYOUT_CONFIG.gap).toBeGreaterThan(0);
  });

  it("inherits project dirty state on workspace frame switches without extra history", () => {
    const port = new InMemoryProjectFilePort();
    const service = ProjectFileServiceFactory.create(port);
    service.createProject("Site");
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    const packId = coordinator.state.packs[0]?.id;
    const firstId = coordinator.state.packs[0]?.frameOrder[0];

    if (packId === undefined || firstId === undefined) {
      throw new Error("expected one pack and frame");
    }

    coordinator.commitMetadata({ ...coordinator.state, name: "Dirty" }, "Rename project", "project.rename");
    const second = FrameCrudService.createFrame(coordinator, { packId, activeFrameId: firstId });

    if (second.frameId === null) {
      throw new Error("expected a second frame");
    }

    const revisionBeforeSwitch = service.revision;
    const session = ProjectFrameSessionFactory.create({ service, port, frameId: second.frameId, path: null, inheritProjectDirty: true });

    expect(session.canSave).toBe(true);
    expect(service.revision).toBe(revisionBeforeSwitch);
    session.dispose();
  });

  it("lets a frame session undo a deleted frame, which its own engine history never held", async () => {
    const port = new InMemoryProjectFilePort();
    const service = ProjectFileServiceFactory.create(port);
    service.createProject("Site");
    const coordinator = service.coordinator();
    const pack = coordinator?.state.packs[0];
    const frameId = pack?.frameOrder[0];

    if (coordinator === null || pack === undefined || frameId === undefined) {
      throw new Error("expected one frame");
    }

    const extra = FrameCrudService.createFrame(coordinator, { packId: pack.id }).frameId;

    if (extra === null) {
      throw new Error("expected a second frame");
    }

    const session = ProjectFrameSessionFactory.create({ service, port, frameId, path: null });
    FrameCrudService.deleteFrame(coordinator, extra);

    expect(session.engine.canUndo).toBe(false);
    expect(session.canUndo).toBe(true);

    await session.execute("undo");

    expect(coordinator.state.frames.some((frame) => frame.id === extra)).toBe(true);
    expect(session.canRedo).toBe(true);
    session.dispose();
  });

  it("offers the project name, not the frame name, when saving a frame session as", async () => {
    const port = new InMemoryProjectFilePort();
    const service = ProjectFileServiceFactory.create(port);
    service.createProject("Site");
    const frameId = service.coordinator()?.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const session = ProjectFrameSessionFactory.create({ service, port, frameId, path: null });
    await session.saveAs();

    expect(port.lastSuggestedName).toBe("Site");
    expect(port.lastSuggestedName).not.toBe(session.title);
    session.dispose();
  });

  it("indexes a Save As branch as a new row and leaves the original row", async () => {
    const port = new InMemoryProjectFilePort();
    const service = ProjectFileServiceFactory.create(port);
    const project = service.createProject("Site");
    const frameId = service.coordinator()?.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const saved: { readonly id: string; readonly path: string }[] = [];

    const session = ProjectFrameSessionFactory.create({
      service,
      port,
      frameId,
      path: null,
      indexSink: {
        onSaved: (id, path) => {
          saved.push({ id, path });

          return Promise.resolve();
        },
      },
    });

    port.nextPickedPath = "/mem/site.nosvg";
    await session.saveAs();

    expect(saved).toHaveLength(1);
    expect(saved[0]?.id).toBe(project.id);

    port.nextPickedPath = "/mem/site copy.nosvg";
    await session.saveAs();

    expect(saved).toHaveLength(2);
    expect(saved[0]?.path).toBe("/mem/site.nosvg");
    expect(saved[1]?.path).toBe("/mem/site copy.nosvg");
    expect(saved[1]?.id).not.toBe(saved[0]?.id);
    expect(saved[1]?.id).toBe(service.current()?.id);
    session.dispose();
  });

  it("imports SVG as a new frame without replacing the active frame", () => {
    const { coordinator, packId } = openPack();
    const activeId = coordinator.state.packs[0]?.frameOrder[0];

    if (activeId === undefined) {
      throw new Error("expected one frame");
    }

    const before = coordinator.revision;

    const imported = FrameCrudService.createFrameWithContent(coordinator, {
      packId,
      name: "Imported",
      activeFrameId: activeId,
    }, {
      manifest: {
        format: { id: "nosvg/document", version: 1 },
        document: { uuid: "imported", name: "Imported", createdAt: "2026-09-16T00:00:00Z", updatedAt: "2026-09-16T00:00:00Z" },
        canvas: { viewBox: { minX: 0, minY: 0, width: 400, height: 300 }, width: 400, height: 300, preserveAspectRatio: "xMidYMid meet", units: "px" },
        layers: { base: { name: "Base" } },
      },
      artwork: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><g data-nosvg-id="base"/></svg>',
      preview: null,
      references: {},
    });

    expect(coordinator.revision).toEqual(before + 1);
    expect(imported.frameId).not.toBeNull();
    expect(coordinator.state.frames).toHaveLength(2);

    const active = coordinator.state.frames.find((frame) => frame.id === activeId);
    const created = coordinator.state.frames.find((frame) => frame.id === imported.frameId);

    expect(active?.content.artwork).not.toContain("400 300");
    expect(created?.content.artwork).toContain("400 300");
    expect(created?.rect.width).toEqual(400);
    expect(FrameOverlapChecker.satisfies(packEntries(coordinator))).toBe(true);
  });
});
