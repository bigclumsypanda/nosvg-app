import type { FrameBackground } from "@/Domain/Project/Interfaces/FrameBackground";
import { FrameBackgroundValidator } from "@/Domain/Project/Models/FrameBackgroundValidator";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { FrameWorkspaceOutcome } from "../Interfaces/FrameWorkspaceOutcome";
import type { ProjectTransactionCoordinator } from "./ProjectTransactionCoordinator";

export class FrameBackgroundService
{
  static setFrameBackground(coordinator: ProjectTransactionCoordinator, frameId: FrameId, background: FrameBackground): FrameWorkspaceOutcome
  {
    const issues = FrameBackgroundValidator.validate(background);

    if (issues.length > 0) {
      throw new Error(`invalid frame background: ${issues.join("; ")}`);
    }

    const state = coordinator.state;
    const frame = state.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      throw new Error(`unknown frame '${frameId}'`);
    }

    const now = new Date().toISOString();
    const currentExport = frame.content.manifest.export ?? { scale: 1, background: { transparent: true } };

    const next = {
      ...state,
      updatedAt: now,
      frames: state.frames.map((candidate) => {
        if (candidate.id !== frameId) {
          return candidate;
        }

        return {
          ...candidate,
          background: { ...background },
          settings: { updatedAt: now },
          content: {
            ...candidate.content,
            manifest: {
              ...candidate.content.manifest,
              export: {
                ...currentExport,
                background: background.mode === "transparent" ? { ...currentExport.background, transparent: true } : { ...currentExport.background, transparent: false, color: background.color },
              },
            },
          },
        };
      }),
    };

    coordinator.commitMetadata(next, "Change frame background", `frame:${frameId}:background`);

    return { project: coordinator.state, frameId, packId: frame.packId };
  }
}
