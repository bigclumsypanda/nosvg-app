import type { FrameManagementToolDependencies } from "../Interfaces/FrameManagementToolDependencies";
import type { NoSvgToolHandlerContext } from "../Interfaces/NoSvgToolHandlerContext";
import { AgentRunScopeModel } from "../Models/AgentRunScope";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolInput } from "../Types/NoSvgToolInput";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import type { SvgToolName } from "../Types/SvgToolName";
import { FrameToolSummary } from "./FrameToolSummary";

export class FrameQueryToolFactory
{
  static create(dependencies: FrameManagementToolDependencies): Partial<Record<SvgToolName, NoSvgToolHandler>>
  {
    return {
      list_frames: (input, context) => Promise.resolve(FrameQueryToolFactory.listFrames(dependencies, input, context)),
      get_frame: (input, context) => Promise.resolve(FrameQueryToolFactory.getFrame(dependencies, input, context)),
    };
  }

  private static listFrames(dependencies: FrameManagementToolDependencies, _input: NoSvgToolInput, _context: NoSvgToolHandlerContext): NoSvgToolOutcome
  {
    const coordinator = dependencies.coordinator();

    if (coordinator === null) {
      return { ok: false as const, error: "no project is open" };
    }

    const state = coordinator.state;
    const pack = state.packs.find((candidate) => candidate.id === dependencies.scope.packId);

    if (pack === undefined) {
      return { ok: false as const, error: "the run pack is no longer open; result discarded" };
    }

    const frames = state.frames
      .filter((frame) => frame.packId === pack.id)
      .sort((left, right) => pack.frameOrder.indexOf(left.id) - pack.frameOrder.indexOf(right.id))
      .map((frame) => FrameToolSummary.listEntry(frame));

    return {
      ok: true as const,
      summary: `pack '${pack.name}' has ${frames.length} frame(s)`,
      data: { packId: pack.id, packName: pack.name, frames },
    };
  }

  private static getFrame(dependencies: FrameManagementToolDependencies, input: NoSvgToolInput, _context: NoSvgToolHandlerContext): NoSvgToolOutcome
  {
    const frameId = input["frameId"];

    if (typeof frameId !== "string" || frameId.length === 0) {
      return { ok: false as const, error: "frameId must be a non-empty string" };
    }

    try {
      AgentRunScopeModel.assertFrameInPack(dependencies.scope, frameId, dependencies.packFrameIds());
    } catch {
      return { ok: false as const, error: `frame '${frameId}' is not part of the active pack` };
    }

    const coordinator = dependencies.coordinator();

    if (coordinator === null) {
      return { ok: false as const, error: "no project is open" };
    }

    const frame = coordinator.state.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined || frame.packId !== dependencies.scope.packId) {
      return { ok: false as const, error: `frame '${frameId}' is not part of the active pack` };
    }

    return {
      ok: true as const,
      summary: `frame '${frame.name}' ${Math.round(frame.rect.width)}x${Math.round(frame.rect.height)}`,
      data: FrameToolSummary.detail(frame),
    };
  }
}
