import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import { FrameLayoutEngine } from "@/Domain/Project/Models/FrameLayoutEngine";
import { FrameRectValidator } from "@/Domain/Project/Models/FrameRectValidator";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { FrameWorkspaceOutcome } from "../Interfaces/FrameWorkspaceOutcome";
import type { FrameResizeEdge } from "../Types/FrameResizeEdge";
import { FrameArtworkViewBoxSync } from "./FrameArtworkViewBoxSync";
import { FrameResizePlanner } from "./FrameResizePlanner";
import type { ProjectTransactionCoordinator } from "./ProjectTransactionCoordinator";

export class FrameLayoutService
{
  static moveFrame(coordinator: ProjectTransactionCoordinator, frameId: FrameId, x: number, y: number): FrameWorkspaceOutcome
  {
    const state = coordinator.state;
    const frame = state.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      throw new Error(`unknown frame '${frameId as string}'`);
    }

    const proposed: FrameRect = { x, y, width: frame.rect.width, height: frame.rect.height };
    FrameRectValidator.assertValid(proposed);
    const packFrames = state.frames.filter((candidate) => candidate.packId === frame.packId);
    const pack = state.packs.find((candidate) => candidate.id === frame.packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${frame.packId as string}'`);
    }

    const result = FrameLayoutEngine.resolve({
      entries: packFrames.map((candidate) => ({ id: candidate.id, rect: candidate.rect })),
      frameOrder: pack.frameOrder,
      initiatingId: frameId,
      proposedRect: proposed,
      push: { dx: x - frame.rect.x, dy: y - frame.rect.y },
    });

    if (!result.ok) {
      throw new Error(`frame move rejected: ${result.reason}`);
    }

    const now = new Date().toISOString();
    const rects = result.proposal.rects;

    const next = {
      ...state,
      updatedAt: now,
      frames: state.frames.map((candidate) => {
        const moved = candidate.packId === frame.packId ? rects[candidate.id as string] : undefined;

        if (moved === undefined) {
          return candidate;
        }

        if (moved.x === candidate.rect.x && moved.y === candidate.rect.y && moved.width === candidate.rect.width && moved.height === candidate.rect.height) {
          return candidate;
        }

        if (candidate.id === frameId) {
          return { ...candidate, rect: { ...moved }, settings: { updatedAt: now } };
        }

        return { ...candidate, rect: { ...moved } };
      }),
    };

    coordinator.commitMetadata(next, `Move frame '${frame.name}'`, `frame:${frameId as string}:moved`);

    return { project: coordinator.state, frameId, packId: frame.packId };
  }

  static resizeFrame(coordinator: ProjectTransactionCoordinator, frameId: FrameId, rect: FrameRect, edge: FrameResizeEdge): FrameWorkspaceOutcome
  {
    const state = coordinator.state;
    const frame = state.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      throw new Error(`unknown frame '${frameId as string}'`);
    }

    FrameRectValidator.assertValid(rect);
    const pack = state.packs.find((candidate) => candidate.id === frame.packId);

    if (pack === undefined) {
      throw new Error(`unknown pack '${frame.packId as string}'`);
    }

    const entries = state.frames.filter((candidate) => candidate.packId === frame.packId).map((candidate) => ({ id: candidate.id, rect: candidate.rect }));
    const proposal = FrameResizePlanner.plan(entries, pack.frameOrder, frameId, frame.rect, rect, edge);

    if (proposal === null) {
      throw new Error("frame resize rejected: push chain could not restore the gap");
    }

    const now = new Date().toISOString();
    const resized = proposal[frameId as string] ?? rect;
    const nextViewBox = { ...frame.content.manifest.canvas.viewBox, width: resized.width, height: resized.height };
    const nextArtwork = FrameArtworkViewBoxSync.syncViewBox(frame.content.artwork, nextViewBox);

    const next = {
      ...state,
      updatedAt: now,
      frames: state.frames.map((candidate) => {
        const moved = candidate.packId === frame.packId ? proposal[candidate.id as string] : undefined;

        if (moved === undefined) {
          return candidate;
        }

        if (candidate.id !== frameId) {
          if (moved.x === candidate.rect.x && moved.y === candidate.rect.y) {
            return candidate;
          }

          return { ...candidate, rect: { ...moved } };
        }

        return {
          ...candidate,
          rect: { ...moved },
          settings: { updatedAt: now },
          content: {
            ...candidate.content,
            artwork: nextArtwork,
            manifest: {
              ...candidate.content.manifest,
              canvas: {
                ...candidate.content.manifest.canvas,
                width: moved.width,
                height: moved.height,
                viewBox: nextViewBox,
              },
              document: { ...candidate.content.manifest.document, updatedAt: now },
            },
          },
        };
      }),
    };

    coordinator.commitMetadata(next, `Resize frame '${frame.name}'`, `frame:${frameId as string}:resized`);

    return { project: coordinator.state, frameId, packId: frame.packId };
  }
}
