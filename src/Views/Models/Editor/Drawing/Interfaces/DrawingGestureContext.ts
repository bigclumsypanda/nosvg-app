import type { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import type { DrawingHitQuery } from "./DrawingHitQuery";
import type { DrawingModeController } from "./DrawingModeController";

export interface DrawingGestureContext
{
  readonly drawing: DrawingModeController;
  readonly session: LayerEditSession;
  readonly pixel: number;
  readonly hitQuery: () => DrawingHitQuery;
  readonly frame: Rect;
}
