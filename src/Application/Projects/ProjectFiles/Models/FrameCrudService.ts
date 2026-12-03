import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { FrameIdFactory } from "@/Domain/Project/Models/FrameIdFactory";
import { FramePlacementPolicy } from "@/Domain/Project/Models/FramePlacementPolicy";
import { NewFrameSize } from "@/Domain/Project/Models/NewFrameSize";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";

import type { CreateFrameInput } from "../Interfaces/CreateFrameInput";
import type { FrameWorkspaceOutcome } from "../Interfaces/FrameWorkspaceOutcome";
import type { ImportedFrameContent } from "../Interfaces/ImportedFrameContent";
import type { ProjectTransactionCoordinator } from "./ProjectTransactionCoordinator";
import { WorkspaceNameValidator } from "./WorkspaceNameValidator";

export class FrameCrudService
{
  static createFrame(coordinator: ProjectTransactionCoordinator, input: CreateFrameInput): FrameWorkspaceOutcome
  {
    const state = coordinator.state;
    const pack = state.packs.find((candidate) => candidate.id === input.packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${input.packId as string}'`);
    }

    if (pack.frameOrder.length >= PROJECT_LIMITS.maxFramesPerPack) {
      throw new Error(`pack '${pack.name}' exceeds the frame limit`);
    }

    const projectSize = NewFrameSize.of(state);
    const width = input.width ?? projectSize.width;
    const height = input.height ?? projectSize.height;
    const defaultName = `Frame ${pack.frameOrder.length + 1}`;
    const trimmed = WorkspaceNameValidator.assertValid(input.name ?? defaultName, "frame");
    const now = new Date().toISOString();
    const frameId = FrameIdFactory.create();
    const entries = state.frames.filter((frame) => frame.packId === input.packId).map((frame) => ({ id: frame.id, rect: frame.rect }));

    const placement = FramePlacementPolicy.place({
      entries,
      frameOrder: pack.frameOrder,
      ...(input.activeFrameId === undefined ? {} : { activeFrameId: input.activeFrameId }),
      width,
      height,
      ...(input.desiredPoint === undefined ? {} : { desiredPoint: input.desiredPoint }),
      newFrameId: frameId,
    });

    if (placement === null) {
      throw new Error("frame placement failed: no free position and push chain rejected the preferred spot");
    }

    const template = ProjectFileFactory.createFrame({ frameId, packId: input.packId, frameName: trimmed, width, height, now });
    const frame: Frame = { ...template, rect: { ...placement.rect } };
    const rects = placement.rects;
    const frames = [...state.frames];

    for (const existing of state.frames) {
      if (existing.packId !== input.packId) {
        continue;
      }

      const moved = rects[existing.id as string];

      if (moved !== undefined && (moved.x !== existing.rect.x || moved.y !== existing.rect.y)) {
        frames[frames.indexOf(existing)] = { ...existing, rect: { ...moved } };
      }
    }

    frames.push(frame);

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: state.packs.map((candidate) => candidate.id === input.packId ? { ...candidate, frameOrder: [...candidate.frameOrder, frameId], settings: { updatedAt: now } } : candidate),
      frames,
    };

    coordinator.commitMetadata(next, `Create frame '${trimmed}'`, `frame:${frameId as string}:created`);

    return { project: coordinator.state, frameId, packId: input.packId, frame };
  }

  static createFrameWithContent(coordinator: ProjectTransactionCoordinator, input: CreateFrameInput, content: ImportedFrameContent): FrameWorkspaceOutcome
  {
    const state = coordinator.state;
    const pack = state.packs.find((candidate) => candidate.id === input.packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${input.packId as string}'`);
    }

    if (pack.frameOrder.length >= PROJECT_LIMITS.maxFramesPerPack) {
      throw new Error(`pack '${pack.name}' exceeds the frame limit`);
    }

    const width = input.width ?? content.manifest.canvas.width;
    const height = input.height ?? content.manifest.canvas.height;
    const defaultName = `Frame ${pack.frameOrder.length + 1}`;
    const trimmed = WorkspaceNameValidator.assertValid(input.name ?? defaultName, "frame");
    const now = new Date().toISOString();
    const frameId = FrameIdFactory.create();
    const entries = state.frames.filter((frame) => frame.packId === input.packId).map((frame) => ({ id: frame.id, rect: frame.rect }));

    const placement = FramePlacementPolicy.place({
      entries,
      frameOrder: pack.frameOrder,
      ...(input.activeFrameId === undefined ? {} : { activeFrameId: input.activeFrameId }),
      width,
      height,
      ...(input.desiredPoint === undefined ? {} : { desiredPoint: input.desiredPoint }),
      newFrameId: frameId,
    });

    if (placement === null) {
      throw new Error("frame placement failed: no free position and push chain rejected the preferred spot");
    }

    const template = ProjectFileFactory.createFrame({ frameId, packId: input.packId, frameName: trimmed, width, height, now });

    const frame: Frame = {
      ...template,
      rect: { ...placement.rect },
      content: {
        manifest: {
          ...content.manifest,
          document: { ...content.manifest.document, uuid: frameId, name: trimmed, updatedAt: now },
        },
        artwork: content.artwork,
        preview: content.preview,
        references: { ...content.references },
      },
    };

    const rects = placement.rects;
    const frames = [...state.frames];

    for (const existing of state.frames) {
      if (existing.packId !== input.packId) {
        continue;
      }

      const moved = rects[existing.id as string];

      if (moved !== undefined && (moved.x !== existing.rect.x || moved.y !== existing.rect.y)) {
        frames[frames.indexOf(existing)] = { ...existing, rect: { ...moved } };
      }
    }

    frames.push(frame);

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: state.packs.map((candidate) => candidate.id === input.packId ? { ...candidate, frameOrder: [...candidate.frameOrder, frameId], settings: { updatedAt: now } } : candidate),
      frames,
    };

    coordinator.commitMetadata(next, `Import frame '${trimmed}'`, `frame:${frameId as string}:created`);

    return { project: coordinator.state, frameId, packId: input.packId, frame };
  }

  static renameFrame(coordinator: ProjectTransactionCoordinator, frameId: FrameId, name: string): FrameWorkspaceOutcome
  {
    const trimmed = WorkspaceNameValidator.assertValid(name, "frame");
    const state = coordinator.state;
    const frame = state.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      throw new Error(`unknown frame '${frameId as string}'`);
    }

    const now = new Date().toISOString();

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      frames: state.frames.map((candidate) => {
        if (candidate.id !== frameId) {
          return candidate;
        }

        return {
          ...candidate,
          name: trimmed,
          settings: { updatedAt: now },
          content: { ...candidate.content, manifest: { ...candidate.content.manifest, document: { ...candidate.content.manifest.document, name: trimmed, updatedAt: now } } },
        };
      }),
    };

    coordinator.commitMetadata(next, `Rename frame to '${trimmed}'`, `frame:${frameId as string}:renamed`);

    return { project: coordinator.state, frameId, packId: frame.packId };
  }

  static duplicateFrame(coordinator: ProjectTransactionCoordinator, frameId: FrameId): FrameWorkspaceOutcome
  {
    const state = coordinator.state;
    const source = state.frames.find((candidate) => candidate.id === frameId);

    if (source === undefined) {
      throw new Error(`unknown frame '${frameId as string}'`);
    }

    const pack = state.packs.find((candidate) => candidate.id === source.packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${source.packId as string}'`);
    }

    if (pack.frameOrder.length >= PROJECT_LIMITS.maxFramesPerPack) {
      throw new Error(`pack '${pack.name}' exceeds the frame limit`);
    }

    const now = new Date().toISOString();
    const newId = FrameIdFactory.create();
    const copyName = WorkspaceNameValidator.assertValid(`${source.name} copy`, "frame");
    const entries = state.frames.filter((frame) => frame.packId === source.packId).map((frame) => ({ id: frame.id, rect: frame.rect }));

    const placement = FramePlacementPolicy.place({
      entries,
      frameOrder: pack.frameOrder,
      activeFrameId: source.id,
      width: source.rect.width,
      height: source.rect.height,
      newFrameId: newId,
    });

    if (placement === null) {
      throw new Error("frame duplication failed: push chain rejected the preferred spot");
    }

    const copy: Frame = {
      ...source,
      id: newId,
      name: copyName,
      rect: { ...placement.rect },
      settings: { updatedAt: now },
      content: {
        manifest: { ...structuredClone(source.content.manifest), document: { ...source.content.manifest.document, uuid: newId, name: copyName, createdAt: now, updatedAt: now } },
        artwork: source.content.artwork,
        preview: source.content.preview,
        references: { ...source.content.references },
      },
    };

    const rects = placement.rects;

    const frames = state.frames.map((candidate) => {
      if (candidate.packId !== source.packId) {
        return candidate;
      }

      const moved = rects[candidate.id as string];

      if (moved === undefined || (moved.x === candidate.rect.x && moved.y === candidate.rect.y)) {
        return candidate;
      }

      return { ...candidate, rect: { ...moved } };
    });

    frames.push(copy);

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: state.packs.map((candidate) => candidate.id === source.packId ? { ...candidate, frameOrder: [...candidate.frameOrder, newId], settings: { updatedAt: now } } : candidate),
      frames,
    };

    coordinator.commitMetadata(next, `Duplicate frame '${source.name}'`, `frame:${newId as string}:created`);

    return { project: coordinator.state, frameId: newId, packId: source.packId, frame: copy };
  }

  static deleteFrame(coordinator: ProjectTransactionCoordinator, frameId: FrameId): FrameWorkspaceOutcome
  {
    const state = coordinator.state;
    const frame = state.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      throw new Error(`unknown frame '${frameId as string}'`);
    }

    const pack = state.packs.find((candidate) => candidate.id === frame.packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${frame.packId as string}'`);
    }

    const order = pack.frameOrder.filter((idValue) => idValue !== frameId);
    const removedIndex = pack.frameOrder.findIndex((idValue) => idValue === frameId);
    const fallback = order[Math.min(removedIndex, order.length - 1)] ?? null;
    const now = new Date().toISOString();

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: state.packs.map((candidate) => candidate.id === frame.packId ? { ...candidate, frameOrder: [...order], settings: { updatedAt: now } } : candidate),
      frames: state.frames.filter((candidate) => candidate.id !== frameId),
    };

    coordinator.commitMetadata(next, `Delete frame '${frame.name}'`, `scope-deleted:frame:${frameId as string}`);

    return { project: coordinator.state, frameId: null, packId: frame.packId, fallbackFrameId: fallback };
  }

  static reorderFrames(coordinator: ProjectTransactionCoordinator, packId: PackId, orderedIds: readonly FrameId[]): FrameWorkspaceOutcome
  {
    const state = coordinator.state;
    const pack = state.packs.find((candidate) => candidate.id === packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${packId as string}'`);
    }

    const current = new Set(pack.frameOrder.map((idValue) => idValue as string));
    const nextOrder = orderedIds.map((idValue) => idValue as string);

    if (nextOrder.length !== pack.frameOrder.length || !nextOrder.every((idValue) => current.has(idValue))) {
      throw new Error("frame reorder must contain exactly the current frames");
    }

    const now = new Date().toISOString();

    const next: ProjectFile = {
      ...state,
      updatedAt: now,
      packs: state.packs.map((candidate) => candidate.id === packId ? { ...candidate, frameOrder: [...orderedIds], settings: { updatedAt: now } } : candidate),
    };

    coordinator.commitMetadata(next, "Reorder frames", `pack:${packId as string}:frames-reordered`);

    return { project: coordinator.state, frameId: null, packId };
  }
}
