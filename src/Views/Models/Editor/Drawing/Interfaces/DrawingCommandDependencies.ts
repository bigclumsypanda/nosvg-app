import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import type { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";

export interface DrawingCommandDependencies
{
  readonly session: () => LayerEditSession | null;
  readonly selection: () => readonly string[];
  readonly setSelection: (keys: readonly string[]) => void;
  readonly nodeSelection: () => readonly PathNodeRef[];
  readonly setNodeSelection: (refs: readonly PathNodeRef[]) => void;
  readonly viewBox: () => ViewBox;
  readonly changed: () => void;
}
