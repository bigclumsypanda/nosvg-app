import type { TFunction } from "i18next";
import { useCallback } from "react";

import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import type { Pack } from "@/Domain/Project/Interfaces/Pack";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export type PackTreeFrameActionDeps = {
  readonly activePack: Pack | null;
  readonly coordinator: ProjectTransactionCoordinator | null;
  readonly setCommandError: (message: string | null) => void;
  readonly onChanged: () => void;
  readonly onSelectFrame: (frameId: FrameId) => void;
  readonly onFrameCreated?: (frameId: FrameId) => void;
};

export function usePackTreeFrameActions(deps: PackTreeFrameActionDeps, t: TFunction)
{
  const failFrameOp = useCallback((error: unknown): void => {
    if (error instanceof Error) {
      console.warn("[nosvg] pack tree frame command failed", error);
      deps.setCommandError(t("workspace.errors.failed", { reason: error.message }));

      return;
    }

    deps.setCommandError(t("layers.errors.failed"));
  }, [deps, t]);

  const createFrame = useCallback((anchorFrameId: string | null): void => {
    if (deps.activePack === null || deps.coordinator === null) {
      deps.setCommandError(t("layers.errors.failed"));

      return;
    }

    try {
      const outcome = FrameCrudService.createFrame(deps.coordinator, {
        packId: deps.activePack.id,
        ...(anchorFrameId === null ? {} : { activeFrameId: anchorFrameId as FrameId }),
      });

      deps.onChanged();

      if (outcome.frameId !== null) {
        deps.onSelectFrame(outcome.frameId);
        deps.onFrameCreated?.(outcome.frameId);
      }
    } catch (error) {
      failFrameOp(error);
    }
  }, [deps, failFrameOp, t]);

  const duplicateFrame = useCallback((frameId: string): void => {
    if (deps.coordinator === null) {
      deps.setCommandError(t("layers.errors.failed"));

      return;
    }

    try {
      const outcome = FrameCrudService.duplicateFrame(deps.coordinator, frameId as FrameId);
      deps.onChanged();

      if (outcome.frameId !== null) {
        deps.onSelectFrame(outcome.frameId);
        deps.onFrameCreated?.(outcome.frameId);
      }
    } catch (error) {
      failFrameOp(error);
    }
  }, [deps, failFrameOp, t]);

  const deleteFrames = useCallback((frameIds: readonly string[]): void => {
    if (deps.activePack === null || deps.coordinator === null || frameIds.length === 0) {
      return;
    }

    let fallback: FrameId | null = null;

    try {
      for (const frameId of frameIds) {
        const outcome = FrameCrudService.deleteFrame(deps.coordinator, frameId as FrameId);

        if (outcome.fallbackFrameId !== undefined && outcome.fallbackFrameId !== null) {
          fallback = outcome.fallbackFrameId;
        }
      }

      deps.onChanged();

      if (fallback !== null) {
        deps.onSelectFrame(fallback);
      }
    } catch (error) {
      failFrameOp(error);
    }
  }, [deps, failFrameOp]);

  return {
    failFrameOp,
    createFrame,
    duplicateFrame,
    deleteFrames,
  };
}
