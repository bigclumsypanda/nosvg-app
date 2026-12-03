import { FrameBackgroundService } from "@/Application/Projects/ProjectFiles/Models/FrameBackgroundService";
import { FrameLayoutService } from "@/Application/Projects/ProjectFiles/Models/FrameLayoutService";
import type { FrameResizeEdge } from "@/Application/Projects/ProjectFiles/Types/FrameResizeEdge";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { FrameManagementToolDependencies } from "../Interfaces/FrameManagementToolDependencies";
import { AgentRunScopeModel } from "../Models/AgentRunScope";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import type { SvgToolName } from "../Types/SvgToolName";
import { FrameMutationToolSupport } from "./FrameMutationToolSupport";

export class FrameGeometryToolFactory
{
  static create(dependencies: FrameManagementToolDependencies): Partial<Record<SvgToolName, NoSvgToolHandler>>
  {
    return {
      move_frame: (input) => Promise.resolve(FrameGeometryToolFactory.moveFrame(dependencies, input)),
      resize_frame: (input) => Promise.resolve(FrameGeometryToolFactory.resizeFrame(dependencies, input)),
      set_frame_background: (input) => Promise.resolve(FrameGeometryToolFactory.background(dependencies, input)),
    };
  }

  private static membershipError(dependencies: FrameManagementToolDependencies, frameId: unknown): string | null
  {
    if (typeof frameId !== "string") {
      return "frameId must be a non-empty string";
    }

    try {
      AgentRunScopeModel.assertFrameInPack(dependencies.scope, frameId, dependencies.packFrameIds());
    } catch {
      return `frame '${frameId}' is not part of the active pack`;
    }

    return null;
  }

  private static moveFrame(dependencies: FrameManagementToolDependencies, input: Record<string, unknown>): NoSvgToolOutcome
  {
    const membership = FrameGeometryToolFactory.membershipError(dependencies, input["frameId"]);

    if (membership !== null) {
      return { ok: false, error: membership };
    }

    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return { ok: false, error: "no project is open" };
    }

    const lock = FrameMutationToolSupport.agentLockOf(coordinator, input["frameId"] as string);

    if (lock !== null) {
      return { ok: false, error: lock };
    }

    try {
      FrameLayoutService.moveFrame(coordinator, input["frameId"] as FrameId, input["x"] as number, input["y"] as number);
      const detail = FrameMutationToolSupport.detailOf(dependencies, input["frameId"] as string);

      if (detail === null) {
        return { ok: false, error: `frame '${String(input["frameId"])}' is not part of the active pack` };
      }

      return { ok: true, summary: `moved frame '${FrameMutationToolSupport.frameNameOf(detail, input["frameId"] as string)}'`, data: detail };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "frame move failed" };
    }
  }

  private static resizeFrame(dependencies: FrameManagementToolDependencies, input: Record<string, unknown>): NoSvgToolOutcome
  {
    const membership = FrameGeometryToolFactory.membershipError(dependencies, input["frameId"]);

    if (membership !== null) {
      return { ok: false, error: membership };
    }

    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return { ok: false, error: "no project is open" };
    }

    const lock = FrameMutationToolSupport.agentLockOf(coordinator, input["frameId"] as string);

    if (lock !== null) {
      return { ok: false, error: lock };
    }

    const frameId = input["frameId"] as string;
    const current = coordinator.state.frames.find((candidate) => candidate.id === frameId);

    if (current === undefined || current.packId !== dependencies.scope.packId) {
      return { ok: false, error: `frame '${frameId}' is not part of the active pack` };
    }

    const edge = FrameGeometryToolFactory.edgeOf(input["edge"]);

    if (edge === null) {
      return { ok: false, error: "edge must be a valid resize edge" };
    }

    try {
      FrameLayoutService.resizeFrame(coordinator, frameId as FrameId, { x: current.rect.x, y: current.rect.y, width: input["width"] as number, height: input["height"] as number }, edge);
      const detail = FrameMutationToolSupport.detailOf(dependencies, frameId);

      if (detail === null) {
        return { ok: false, error: `frame '${frameId}' is not part of the active pack` };
      }

      return { ok: true, summary: `resized frame '${FrameMutationToolSupport.frameNameOf(detail, frameId)}'`, data: detail };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "frame resize failed" };
    }
  }

  private static background(dependencies: FrameManagementToolDependencies, input: Record<string, unknown>): NoSvgToolOutcome
  {
    const membership = FrameGeometryToolFactory.membershipError(dependencies, input["frameId"]);

    if (membership !== null) {
      return { ok: false, error: membership };
    }

    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return { ok: false, error: "no project is open" };
    }

    const lock = FrameMutationToolSupport.agentLockOf(coordinator, input["frameId"] as string);

    if (lock !== null) {
      return { ok: false, error: lock };
    }

    try {
      FrameBackgroundService.setFrameBackground(coordinator, input["frameId"] as FrameId, input["mode"] === "solid" ? { mode: "solid", color: input["color"] as string } : { mode: "transparent" });
      const detail = FrameMutationToolSupport.detailOf(dependencies, input["frameId"] as string);

      if (detail === null) {
        return { ok: false, error: `frame '${String(input["frameId"])}' is not part of the active pack` };
      }

      return { ok: true, summary: `updated background of frame '${FrameMutationToolSupport.frameNameOf(detail, input["frameId"] as string)}'`, data: detail };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "frame background update failed" };
    }
  }

  private static edgeOf(value: unknown): FrameResizeEdge | null
  {
    if (value === undefined) {
      return "bottom-right";
    }

    const edges: readonly string[] = ["left", "right", "top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right"];

    if (typeof value === "string" && edges.includes(value)) {
      return value as FrameResizeEdge;
    }

    return null;
  }
}
