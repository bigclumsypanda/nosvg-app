import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { DrawingModeController } from "../../Models/Editor/Drawing/Interfaces/DrawingModeController";
import type { LayerEditingMenu } from "../../Models/Editor/Layers/Interfaces/LayerEditingMenu";

export function useLayerEditingMenu(input: { readonly drawing: DrawingModeController; readonly selectFrame: (frameId: FrameId) => void }): LayerEditingMenu
{
  const { t } = useTranslation("editor");
  const { drawing, selectFrame } = input;

  return useMemo(() => ({
    blockedReason: (frameId: string, layerId: string) => {
      const blocker = drawing.editBlocker(layerId, frameId as FrameId);

      return blocker === null ? null : t(`drawing.editBlocked.${blocker}`);
    },
    edit: (frameId: string, layerId: string) => {
      selectFrame(frameId as FrameId);
      drawing.editLayer(layerId, frameId as FrameId);
    },
  }), [drawing, selectFrame, t]);
}
