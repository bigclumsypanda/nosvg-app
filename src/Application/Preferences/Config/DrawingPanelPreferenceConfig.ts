import type { DrawingPanelPreference } from "../Interfaces/DrawingPanelPreference";
import type { DrawingPanelSide } from "../Types/DrawingPanelSide";

export const DRAWING_PANEL_SIDES: readonly DrawingPanelSide[] = ["left", "right"];

export const DEFAULT_DRAWING_PANEL_PREFERENCE: DrawingPanelPreference = { side: "left" };
