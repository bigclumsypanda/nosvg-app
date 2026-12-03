import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { FrameIdFactory } from "@/Domain/Project/Models/FrameIdFactory";
import { PackIdFactory } from "@/Domain/Project/Models/PackIdFactory";
import type { PackId } from "@/Domain/Project/Types/PackId";

import type { PackWorkspaceOutcome } from "../Interfaces/PackWorkspaceOutcome";
import type { ProjectTransactionCoordinator } from "./ProjectTransactionCoordinator";
import { WorkspaceNameValidator } from "./WorkspaceNameValidator";

export class PackWorkspaceService
{
  static createPack(coordinator: ProjectTransactionCoordinator, name: string): PackWorkspaceOutcome
  {
    const trimmed = WorkspaceNameValidator.assertValid(name, "pack");
    const state = coordinator.state;

    if (state.packs.length >= PROJECT_LIMITS.maxPacksPerProject) {
      throw new Error(`project must contain at most ${PROJECT_LIMITS.maxPacksPerProject} packs`);
    }

    const now = new Date().toISOString();
    const packId = PackIdFactory.create();

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: [...state.packs, { id: packId, name: trimmed, frameOrder: [], settings: { updatedAt: now } }],
    };

    coordinator.commitMetadata(next, `Create pack '${trimmed}'`, `pack:${packId as string}:created`);

    return { project: coordinator.state, packId };
  }

  static renamePack(coordinator: ProjectTransactionCoordinator, packId: PackId, name: string): PackWorkspaceOutcome
  {
    const trimmed = WorkspaceNameValidator.assertValid(name, "pack");
    const state = coordinator.state;
    const pack = state.packs.find((candidate) => candidate.id === packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${packId as string}'`);
    }

    const now = new Date().toISOString();

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: state.packs.map((candidate) => candidate.id === packId ? { ...candidate, name: trimmed, settings: { updatedAt: now } } : candidate),
    };

    coordinator.commitMetadata(next, `Rename pack to '${trimmed}'`, `pack:${packId as string}:renamed`);

    return { project: coordinator.state, packId };
  }

  static duplicatePack(coordinator: ProjectTransactionCoordinator, packId: PackId): PackWorkspaceOutcome
  {
    const state = coordinator.state;
    const pack = state.packs.find((candidate) => candidate.id === packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${packId as string}'`);
    }

    if (state.packs.length >= PROJECT_LIMITS.maxPacksPerProject) {
      throw new Error(`project must contain at most ${PROJECT_LIMITS.maxPacksPerProject} packs`);
    }

    const now = new Date().toISOString();
    const newPackId = PackIdFactory.create();
    const framesOfPack = state.frames.filter((frame) => frame.packId === packId);
    const idMap = new Map<string, string>();
    const nowIso = now;

    for (const frame of framesOfPack) {
      idMap.set(frame.id, FrameIdFactory.create());
    }

    const copiedFrames = framesOfPack.map((frame) => {
      const newId = idMap.get(frame.id) as string;

      return {
        ...frame,
        id: newId as typeof frame.id,
        packId: newPackId,
        content: {
          manifest: structuredClone(frame.content.manifest),
          artwork: frame.content.artwork,
          preview: frame.content.preview,
          references: { ...frame.content.references },
        },
        settings: { updatedAt: nowIso },
      };
    });

    const newOrder = pack.frameOrder.map((frameId) => idMap.get(frameId as string) as typeof frameId);
    const trimmedBase = pack.name.trim();
    const copyName = WorkspaceNameValidator.assertValid(`${trimmedBase} copy`, "pack");

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: [...state.packs, { id: newPackId, name: copyName, frameOrder: newOrder, settings: { updatedAt: now } }],
      frames: [...state.frames, ...copiedFrames],
    };

    coordinator.commitMetadata(next, `Duplicate pack '${pack.name}'`, `pack:${newPackId as string}:created`);

    return { project: coordinator.state, packId: newPackId };
  }

  static deletePack(coordinator: ProjectTransactionCoordinator, packId: PackId): PackWorkspaceOutcome
  {
    const state = coordinator.state;

    if (state.packs.length <= 1) {
      throw new Error("project must contain at least one pack");
    }

    const pack = state.packs.find((candidate) => candidate.id === packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${packId as string}'`);
    }

    const now = new Date().toISOString();

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: state.packs.filter((candidate) => candidate.id !== packId),
      frames: state.frames.filter((frame) => frame.packId !== packId),
    };

    coordinator.commitMetadata(next, `Delete pack '${pack.name}'`, `scope-deleted:pack:${packId as string}`);

    const fallback = next.packs[0]?.id ?? null;

    return { project: coordinator.state, packId: fallback };
  }
}
