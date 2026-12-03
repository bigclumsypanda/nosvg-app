import type { EditorPanelPlan } from "../Interfaces/EditorPanelPlan";
import type { EditorPanelPlanInput } from "../Interfaces/EditorPanelPlanInput";

export class EditorPanelPlanner
{
  static plan({ fullView, drawingActive, drawingSide }: EditorPanelPlanInput): EditorPanelPlan
  {
    if (drawingActive) {
      return {
        layers: drawingSide === "left" ? "drawing" : "hidden",
        inspector: drawingSide === "right" ? "drawing" : "hidden",
        chat: false,
        rail: false,
      };
    }

    if (fullView) {
      return { layers: "hidden", inspector: "hidden", chat: false, rail: false };
    }

    return { layers: "own", inspector: "own", chat: true, rail: true };
  }
}
