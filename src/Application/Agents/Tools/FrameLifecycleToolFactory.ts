import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";

import type { FrameManagementToolDependencies } from "../Interfaces/FrameManagementToolDependencies";
import { AgentRunScopeModel } from "../Models/AgentRunScope";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import type { SvgToolName } from "../Types/SvgToolName";
import { FrameMutationToolSupport } from "./FrameMutationToolSupport";

export class FrameLifecycleToolFactory
{
  static create(dependencies: FrameManagementToolDependencies): Partial<Record<SvgToolName, NoSvgToolHandler>>
  {
    return {
      create_frame: (input) => Promise.resolve(FrameLifecycleToolFactory.createFrame(dependencies, input)),
      rename_frame: (input) => Promise.resolve(FrameLifecycleToolFactory.renameFrame(dependencies, input)),
      delete_frame: (input) => Promise.resolve(FrameLifecycleToolFactory.deleteFrame(dependencies, input)),
    };
  }

  private static createFrame(dependencies: FrameManagementToolDependencies, input: Record<string, unknown>): NoSvgToolOutcome
  {
    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return { ok: false, error: "no project is open" };
    }

    if (FrameMutationToolSupport.packNameOf(dependencies) === null) {
      return { ok: false, error: "the run pack is no longer open; result discarded" };
    }

    try {
      const outcome = FrameCrudService.createFrame(coordinator, {
        packId: dependencies.scope.packId as PackId,
        ...(typeof input["name"] === "string" ? { name: input["name"] } : {}),
        ...(typeof input["width"] === "number" ? { width: input["width"] } : {}),
        ...(typeof input["height"] === "number" ? { height: input["height"] } : {}),
        ...(typeof input["x"] === "number" && typeof input["y"] === "number" ? { desiredPoint: { x: input["x"], y: input["y"] } } : {}),
      });

      if (outcome.frame === undefined) {
        return { ok: false, error: "frame creation failed" };
      }

      return {
        ok: true,
        summary: `created frame '${outcome.frame.name}' (${outcome.frameId as string})`,
        data: FrameMutationToolSupport.detailOf(dependencies, outcome.frameId as string),
      };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "frame creation failed" };
    }
  }

  private static renameFrame(dependencies: FrameManagementToolDependencies, input: Record<string, unknown>): NoSvgToolOutcome
  {
    const frameId = input["frameId"];

    if (typeof frameId !== "string") {
      return { ok: false, error: "frameId must be a non-empty string" };
    }

    try {
      AgentRunScopeModel.assertFrameInPack(dependencies.scope, frameId, dependencies.packFrameIds());
    } catch {
      return { ok: false, error: `frame '${frameId}' is not part of the active pack` };
    }

    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return { ok: false, error: "no project is open" };
    }

    const lock = FrameMutationToolSupport.agentLockOf(coordinator, frameId);

    if (lock !== null) {
      return { ok: false, error: lock };
    }

    try {
      FrameCrudService.renameFrame(coordinator, frameId as FrameId, input["name"] as string);
      const detail = FrameMutationToolSupport.detailOf(dependencies, frameId);

      if (detail === null) {
        return { ok: false, error: `frame '${frameId}' is not part of the active pack` };
      }

      return { ok: true, summary: `renamed frame to '${FrameMutationToolSupport.frameNameOf(detail, frameId)}'`, data: detail };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "frame rename failed" };
    }
  }

  private static deleteFrame(dependencies: FrameManagementToolDependencies, input: Record<string, unknown>): NoSvgToolOutcome
  {
    const frameId = input["frameId"];

    if (typeof frameId !== "string") {
      return { ok: false, error: "frameId must be a non-empty string" };
    }

    try {
      AgentRunScopeModel.assertFrameInPack(dependencies.scope, frameId, dependencies.packFrameIds());
    } catch {
      return { ok: false, error: `frame '${frameId}' is not part of the active pack` };
    }

    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return { ok: false, error: "no project is open" };
    }

    const condemned = coordinator.state.frames.find((candidate) => candidate.id === frameId);

    if (condemned === undefined || condemned.packId !== dependencies.scope.packId) {
      return { ok: false, error: `frame '${frameId}' is not part of the active pack` };
    }

    const lock = FrameMutationToolSupport.agentLockOf(coordinator, frameId);

    if (lock !== null) {
      return { ok: false, error: lock };
    }

    try {
      FrameCrudService.deleteFrame(coordinator, frameId as FrameId);

      return { ok: true, summary: `deleted frame '${condemned.name}'`, data: { frameId } };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "frame deletion failed" };
    }
  }
}
