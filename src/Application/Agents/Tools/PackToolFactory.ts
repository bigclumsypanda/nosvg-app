import type { FrameManagementToolDependencies } from "../Interfaces/FrameManagementToolDependencies";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import type { SvgToolName } from "../Types/SvgToolName";
import { FrameToolSummary } from "./FrameToolSummary";

export class PackToolFactory
{
  static create(dependencies: FrameManagementToolDependencies): Partial<Record<SvgToolName, NoSvgToolHandler>>
  {
    return {
      list_packs: () => Promise.resolve(PackToolFactory.listPacks(dependencies)),
      switch_pack: (input) => Promise.resolve(PackToolFactory.switchPack(dependencies, input["packId"])),
    };
  }

  private static listPacks(dependencies: FrameManagementToolDependencies): NoSvgToolOutcome
  {
    const state = dependencies.coordinator()?.state;

    if (state === undefined) {
      return { ok: false, error: "no project is open" };
    }

    const packs = state.packs.map((pack) => ({
      packId: pack.id,
      name: pack.name,
      frames: pack.frameOrder.length,
      ...(pack.id === dependencies.scope.packId ? { current: true } : {}),
    }));

    return { ok: true, summary: `the project has ${packs.length} pack(s)`, data: { packs } };
  }

  private static switchPack(dependencies: FrameManagementToolDependencies, packId: unknown): NoSvgToolOutcome
  {
    const state = dependencies.coordinator()?.state;

    if (state === undefined) {
      return { ok: false, error: "no project is open" };
    }

    const pack = state.packs.find((candidate) => candidate.id === packId);

    if (pack === undefined) {
      return { ok: false, error: `the project has no pack '${String(packId)}'; call list_packs` };
    }

    if (dependencies.switchPack === undefined) {
      return { ok: false, error: "switching packs is not available here" };
    }

    if (pack.id !== dependencies.scope.packId) {
      dependencies.switchPack(pack.id);
    }

    const frames = state.frames
      .filter((frame) => frame.packId === pack.id)
      .sort((left, right) => pack.frameOrder.indexOf(left.id) - pack.frameOrder.indexOf(right.id))
      .map((frame) => FrameToolSummary.listEntry(frame));

    return { ok: true, summary: `now working in pack '${pack.name}' (${frames.length} frame(s))`, data: { packId: pack.id, packName: pack.name, frames } };
  }
}
