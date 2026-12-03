import { describe, expect, it } from "vitest";

import { FrameLayoutService } from "@/Application/Projects/ProjectFiles/Models/FrameLayoutService";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

describe("ProjectTransactionCoordinator", () => {
  it("bumps one monotonic revision per metadata commit with one history item", () => {
    const project = ProjectFileFactory.create({});
    const coordinator = new ProjectTransactionCoordinator(project);
    const first = coordinator.revision;
    const next = { ...coordinator.state, name: "Renamed" };
    coordinator.commitMetadata(next, "Rename project", "project.rename");

    expect(coordinator.revision).toEqual(first + 1);
    expect(coordinator.state.name).toEqual("Renamed");

    coordinator.undo();

    expect(coordinator.state.name).toEqual(project.name);
    expect(coordinator.revision).toEqual(first + 2);

    coordinator.redo();

    expect(coordinator.state.name).toEqual("Renamed");
  });

  it("bridges per-frame commits into the project revision stream", () => {
    const project = ProjectFileFactory.create({});
    const coordinator = new ProjectTransactionCoordinator(project);
    const frameId = coordinator.state.frames[0]?.id;

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const first = coordinator.revision;
    coordinator.noteFrameCommit(frameId, "frame edit");

    expect(coordinator.revision).toEqual(first + 1);
  });

  it("bridges one engine commit once even when two paths report it", () => {
    const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
    const frameId = coordinator.state.frames[0]?.id;

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const engine = coordinator.adapterFor(frameId).engine;
    const first = coordinator.revision;
    engine.submit({ source: "ai", baseRevision: engine.revision, operations: [{ type: "set_canvas", canvas: { width: 900, height: 600 } }] });
    coordinator.noteFrameCommit(frameId, "live session");
    coordinator.noteFrameCommit(frameId, "agent tool");

    expect(coordinator.revision).toEqual(first + 1);

    coordinator.undo();

    expect(engine.manifest.canvas.width).not.toEqual(900);
    expect(coordinator.canUndo).toBe(false);
  });

  it("undoes a frame edit through the unified timeline without history duplication", () => {
    const project = ProjectFileFactory.create({});
    const coordinator = new ProjectTransactionCoordinator(project);
    const frameId = coordinator.state.frames[0]?.id;

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const adapter = coordinator.adapterFor(frameId);
    const beforeWidth = adapter.engine.manifest.canvas.width;

    adapter.engine.submit({
      source: "human",
      baseRevision: adapter.engine.revision,
      operations: [{ type: "set_canvas", canvas: { width: 900, height: 600 } }],
    });

    coordinator.noteFrameCommit(frameId, "resize canvas");
    const revision = coordinator.revision;

    expect(adapter.engine.manifest.canvas.width).toBe(900);

    coordinator.undo();

    expect(adapter.engine.manifest.canvas.width).toBe(beforeWidth);
    expect(coordinator.revision).toBe(revision + 1);

    coordinator.redo();

    expect(adapter.engine.manifest.canvas.width).toBe(900);
    expect(coordinator.revision).toBe(revision + 2);
  });

  it("makes the live frame engine adopt content a metadata commit rewrote", () => {
    const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
    const frameId = coordinator.state.frames[0]?.id;

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const engine = coordinator.adapterFor(frameId).engine;
    const before = coordinator.revision;
    const resized = { x: 0, y: 0, width: 2048, height: 2048 };
    FrameLayoutService.resizeFrame(coordinator, frameId, resized, "bottom-right");

    expect(engine.manifest.canvas.width).toBe(2048);
    expect(engine.manifest.canvas.viewBox.width).toBe(2048);
    expect(engine.manifest.canvas.viewBox.height).toBe(2048);
    expect(engine.artwork).toContain('viewBox="0 0 2048 2048"');
    expect(coordinator.revision).toBe(before + 1);

    coordinator.undo();

    expect(engine.manifest.canvas.viewBox.width).not.toBe(2048);
    expect(coordinator.canUndo).toBe(false);
  });

  it("keeps a frame commit made after a metadata resize from reviving the old canvas", () => {
    const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
    const frameId = coordinator.state.frames[0]?.id;

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const engine = coordinator.adapterFor(frameId).engine;
    FrameLayoutService.resizeFrame(coordinator, frameId, { x: 0, y: 0, width: 2048, height: 2048 }, "bottom-right");

    engine.submit({
      source: "human",
      baseRevision: engine.revision,
      operations: [{ type: "add_subtree", parentId: "base", index: null, subtreeXml: '<g data-nosvg-id="mark" id="mark"><rect width="10" height="10"/></g>' }],
    });

    coordinator.noteFrameCommit(frameId, "draw");
    const frame = coordinator.state.frames.find((candidate) => candidate.id === frameId);

    expect(frame?.content.manifest.canvas.viewBox.width).toBe(2048);
    expect(frame?.content.artwork).toContain('viewBox="0 0 2048 2048"');
    expect(frame?.content.artwork).toContain('data-nosvg-id="mark"');
  });

  it("never reports canUndo/canRedo out of sync with what undo()/redo() can actually do", () => {
    const project = ProjectFileFactory.create({});
    const coordinator = new ProjectTransactionCoordinator(project);

    expect(coordinator.canUndo).toBe(false);
    expect(() => coordinator.undo()).toThrow(/nothing to undo/);
    expect(coordinator.canRedo).toBe(false);
    expect(() => coordinator.redo()).toThrow(/nothing to redo/);

    coordinator.commitMetadata({ ...coordinator.state, name: "Renamed" }, "Rename project", "project.rename");

    expect(coordinator.canUndo).toBe(true);
    coordinator.undo();
    expect(coordinator.canUndo).toBe(false);
    expect(coordinator.canRedo).toBe(true);
    coordinator.redo();
    expect(coordinator.canRedo).toBe(false);
  });

  it("rebinds the branch identity without revision bump, history item or stale snapshots", () => {
    const project = ProjectFileFactory.create({ name: "Castle" });
    const coordinator = new ProjectTransactionCoordinator(project);
    coordinator.commitMetadata({ ...coordinator.state, name: "Renamed" }, "Rename project", "project.rename");
    const revision = coordinator.revision;
    const events: string[] = [];
    coordinator.subscribe((event) => events.push(event.type));

    coordinator.rebind({ id: "branch-id" as ProjectId, name: "Castle copy", updatedAt: "2026-09-18T00:00:00.000Z" });

    expect(coordinator.state.id).toBe("branch-id");
    expect(coordinator.state.name).toBe("Castle copy");
    expect(coordinator.revision).toBe(revision);
    expect(events).toEqual(["project-identity"]);

    coordinator.undo();

    expect(coordinator.state.id).toBe("branch-id");
    expect(coordinator.state.name).toBe("Castle copy");
    expect(coordinator.canRedo).toBe(true);

    coordinator.redo();

    expect(coordinator.state.id).toBe("branch-id");
    expect(coordinator.state.name).toBe("Castle copy");
  });

  it("follows the unified history, not a frame engine committed to directly outside the coordinator", () => {
    const project = ProjectFileFactory.create({});
    const coordinator = new ProjectTransactionCoordinator(project);
    const frameId = coordinator.state.frames[0]?.id;

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const adapter = coordinator.adapterFor(frameId);

    adapter.engine.submit({
      source: "human",
      baseRevision: adapter.engine.revision,
      operations: [{ type: "set_canvas", canvas: { width: 900, height: 600 } }],
    });

    expect(adapter.engine.canUndo).toBe(true);
    expect(coordinator.canUndo).toBe(false);
    expect(() => coordinator.undo()).toThrow(/nothing to undo/);
  });
});
