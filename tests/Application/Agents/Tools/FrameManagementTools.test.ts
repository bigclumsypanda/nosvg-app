import { describe, expect, it } from "vitest";

import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import type { FrameManagementToolDependencies } from "@/Application/Agents/Interfaces/FrameManagementToolDependencies";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import { LiveRunScope } from "@/Application/Agents/Models/LiveRunScope";
import { FrameGeometryToolFactory } from "@/Application/Agents/Tools/FrameGeometryToolFactory";
import { FrameLifecycleToolFactory } from "@/Application/Agents/Tools/FrameLifecycleToolFactory";
import { FrameManagementToolRegistry } from "@/Application/Agents/Tools/FrameManagementToolRegistry";
import { FrameQueryToolFactory } from "@/Application/Agents/Tools/FrameQueryToolFactory";
import { PackToolFactory } from "@/Application/Agents/Tools/PackToolFactory";
import type { NoSvgToolHandler } from "@/Application/Agents/Types/NoSvgToolHandler";
import type { SvgToolName } from "@/Application/Agents/Types/SvgToolName";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { PackWorkspaceService } from "@/Application/Projects/ProjectFiles/Models/PackWorkspaceService";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { FrameOverlapChecker } from "@/Domain/Project/Models/FrameOverlapChecker";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { PackId } from "@/Domain/Project/Types/PackId";

function openPack()
{
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
  const pack = coordinator.state.packs[0];

  if (pack === undefined) {
    throw new Error("expected one pack");
  }

  return { coordinator, packId: pack.id, packName: pack.name };
}

function dependencies(coordinator: ProjectTransactionCoordinator, scope: AgentRunScope): FrameManagementToolDependencies
{
  return {
    scope,
    coordinator: () => coordinator,
    packFrameIds: () => new Set(coordinator.state.frames.filter((frame) => frame.packId === scope.packId).map((frame) => frame.id)),
  };
}

function scopeFor(packId: string): AgentRunScope
{
  return { projectId: "project-1", packId, chatId: "chat-1", mentionedFrameIds: [], projectRevision: 1 };
}

async function call(handlers: Partial<Record<SvgToolName, NoSvgToolHandler>>, name: SvgToolName, input: Record<string, unknown>)
{
  const handler = handlers[name];

  if (handler === undefined) {
    throw new Error(`no handler for ${name}`);
  }

  return handler(input, { contextKey: "test", isCurrent: () => true });
}

describe("FrameManagementToolRegistry", () => {
  it("registers the pack-scoped frame tools and the pack tools", () => {
    const tools = FrameManagementToolRegistry.createFrameTools();
    const names = tools.map((tool) => tool.name).sort();

    expect(names).toEqual([
      "create_frame",
      "delete_frame",
      "get_frame",
      "list_frames",
      "list_packs",
      "move_frame",
      "rename_frame",
      "resize_frame",
      "set_frame_background",
      "switch_pack",
    ]);
  });

  it("moves a run into another pack, whose frames then resolve while the old pack's stop", async () => {
    const { coordinator, packId } = openPack();
    const other = PackWorkspaceService.createPack(coordinator, "Props").packId as string;
    const created = FrameCrudService.createFrame(coordinator, { packId: other as PackId, name: "Lamp" }).frameId as string;
    const first = coordinator.state.frames.find((frame) => frame.packId === packId)?.id ?? "";
    let active: string = packId;

    const live = (): ScopedAgentRunContext => ({ projectId: "project-1", packId: active, packName: "", projectRevision: 1, frames: [], engineFor: () => null, coordinator: () => coordinator });
    const scope = LiveRunScope.scope({ ...scopeFor(packId), mentionedFrameIds: [first] }, live);

    const tools = {
      ...dependencies(coordinator, scope),
      switchPack: (next: string) => {
        active = next;
      },
    };

    const handlers = { ...PackToolFactory.create(tools), ...FrameQueryToolFactory.create(tools) };

    expect(await call(handlers, "list_packs", {})).toMatchObject({ ok: true, data: { packs: [{ packId, current: true }, { packId: other, name: "Props" }] } });
    expect(await call(handlers, "switch_pack", { packId: "nope" })).toMatchObject({ ok: false });
    expect(await call(handlers, "switch_pack", { packId: other })).toMatchObject({ ok: true, data: { packId: other, frames: [{ frameId: created, name: "Lamp" }] } });

    expect(scope.packId).toBe(other);
    expect(scope.mentionedFrameIds).toEqual([]);
    expect(await call(handlers, "get_frame", { frameId: created })).toMatchObject({ ok: true });
    expect(await call(handlers, "get_frame", { frameId: first })).toMatchObject({ ok: false });
  });

  it("lists only the active pack frames", async () => {
    const { coordinator, packId } = openPack();
    const handlers = FrameQueryToolFactory.create(dependencies(coordinator, scopeFor(packId)));
    const outcome = await call(handlers, "list_frames", {});

    expect(outcome.ok).toBe(true);
  });

  it("rejects forged cross-pack frame reads", async () => {
    const { coordinator, packId } = openPack();
    const handlers = FrameQueryToolFactory.create(dependencies(coordinator, scopeFor(packId)));
    const outcome = await call(handlers, "get_frame", { frameId: "frame-other-pack" });

    expect(outcome).toEqual({ ok: false, error: "frame 'frame-other-pack' is not part of the active pack" });
  });

  it("creates frames through the non-overlap solver", async () => {
    const { coordinator, packId } = openPack();
    const handlers = FrameLifecycleToolFactory.create(dependencies(coordinator, scopeFor(packId)));
    const outcome = await call(handlers, "create_frame", { operationId: "op-1", baseRevision: 1, name: "Second" });

    expect(outcome.ok).toBe(true);
    expect(FrameOverlapChecker.satisfies(coordinator.state.frames.filter((frame) => frame.packId === packId).map((frame) => ({ id: frame.id, rect: frame.rect })))).toBe(true);
  });

  it("resizes frames through layout propagation without overlap", async () => {
    const { coordinator, packId } = openPack();
    const frameId = coordinator.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const handlers = FrameGeometryToolFactory.create(dependencies(coordinator, scopeFor(packId)));

    const outcome = await call(handlers, "resize_frame", {
      operationId: "op-2",
      baseRevision: coordinator.revision,
      frameId,
      width: 1200,
      height: 900,
    });

    expect(outcome.ok).toBe(true);
    expect(FrameOverlapChecker.satisfies(coordinator.state.frames.filter((frame) => frame.packId === packId).map((frame) => ({ id: frame.id, rect: frame.rect })))).toBe(true);
  });

  it("renames by id so chat associations survive, and deletes frames", async () => {
    const { coordinator, packId } = openPack();
    const frameId = coordinator.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    const handlers = FrameLifecycleToolFactory.create(dependencies(coordinator, scopeFor(packId)));

    const renamed = await call(handlers, "rename_frame", {
      operationId: "op-3",
      baseRevision: coordinator.revision,
      frameId,
      name: "Renamed",
    });

    expect(renamed.ok).toBe(true);
    expect(coordinator.state.frames.find((frame) => frame.id === frameId)?.name).toBe("Renamed");

    const removed = await call(handlers, "delete_frame", {
      operationId: "op-4",
      baseRevision: coordinator.revision,
      frameId,
    });

    expect(removed.ok).toBe(true);
    expect(coordinator.state.frames.some((frame) => frame.id === frameId)).toBe(false);
  });
});

describe("frame tools while the user edits the frame by hand", () => {
  it("refuses to delete or resize a locked frame and says why", async () => {
    const { coordinator, packId } = openPack();
    const frameId = coordinator.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    coordinator.adapterFor(frameId).engine.agentGate.lock("the user is editing this frame");
    const lifecycle = FrameLifecycleToolFactory.create(dependencies(coordinator, scopeFor(packId)));
    const geometry = FrameGeometryToolFactory.create(dependencies(coordinator, scopeFor(packId)));

    const removed = await call(lifecycle, "delete_frame", { operationId: "op-5", baseRevision: coordinator.revision, frameId });
    const resized = await call(geometry, "resize_frame", { operationId: "op-6", baseRevision: coordinator.revision, frameId, width: 10, height: 10 });

    expect(removed).toEqual({ ok: false, error: "the user is editing this frame" });
    expect(resized).toEqual({ ok: false, error: "the user is editing this frame" });
    expect(coordinator.state.frames.some((frame) => frame.id === frameId)).toBe(true);
  });
});
