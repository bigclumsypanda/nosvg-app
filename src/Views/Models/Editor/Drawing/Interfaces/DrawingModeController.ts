import type { DrawingPanelSide } from "@/Application/Preferences/Types/DrawingPanelSide";
import type { DrawingBrush } from "@/Domain/Drawing/Interfaces/DrawingBrush";
import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";
import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import type { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { DrawingEditBlocker } from "../Types/DrawingEditBlocker";
import type { DrawingCommands } from "./DrawingCommands";
import type { DrawingEditTarget } from "./DrawingEditTarget";
import type { DrawingNodeCommands } from "./DrawingNodeCommands";
import type { DrawingToolOptions } from "./DrawingToolOptions";

export interface DrawingModeController
{
  readonly active: boolean;
  readonly available: boolean;
  readonly agentRunning: boolean;
  readonly target: DrawingEditTarget | null;
  readonly session: LayerEditSession | null;
  readonly revision: number;
  readonly side: DrawingPanelSide;
  readonly isolation: boolean;
  readonly tool: DrawingToolKind;
  readonly handActive: boolean;
  readonly brush: DrawingBrush;
  readonly eraserWidth: number;
  readonly options: DrawingToolOptions;
  readonly selection: readonly string[];
  readonly nodeSelection: readonly PathNodeRef[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly commands: DrawingCommands;
  readonly nodes: DrawingNodeCommands;
  readonly toggle: () => void;
  readonly editLayer: (layerId: string, frameId?: FrameId) => void;
  readonly editBlocker: (layerId: string, frameId?: FrameId) => DrawingEditBlocker | null;
  readonly startLayer: () => void;
  readonly flush: () => void;
  readonly setTool: (tool: DrawingToolKind) => void;
  readonly selectHand: () => void;
  readonly setBrush: (patch: Partial<DrawingBrush>) => void;
  readonly resetTool: () => void;
  readonly setOptions: (patch: Partial<DrawingToolOptions>) => void;
  readonly setSide: (side: DrawingPanelSide) => void;
  readonly setIsolation: (isolation: boolean) => void;
  readonly select: (keys: readonly string[]) => void;
  readonly selectNodes: (refs: readonly PathNodeRef[]) => void;
  readonly apply: (change: (root: SvgElement) => SvgElement, select?: readonly string[]) => void;
  readonly place: (element: SvgElement, definitions: readonly SvgElement[], select?: boolean) => void;
  readonly addText: (input: { readonly origin: Point; readonly text: string }) => void;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly notifyChanged: () => void;
}
