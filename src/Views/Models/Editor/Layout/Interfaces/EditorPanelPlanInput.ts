import type { DrawingPanelSide } from "@/Application/Preferences/Types/DrawingPanelSide";

export interface EditorPanelPlanInput
{
  readonly fullView: boolean;
  readonly drawingActive: boolean;
  readonly drawingSide: DrawingPanelSide;
}
