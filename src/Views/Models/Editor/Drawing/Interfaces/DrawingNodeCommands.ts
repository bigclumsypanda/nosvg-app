import type { PathNodeType } from "@/Domain/Editing/Types/PathNodeType";

export interface DrawingNodeCommands
{
  readonly setType: (type: PathNodeType) => void;
  readonly insert: () => void;
  readonly remove: () => void;
  readonly removePlain: () => void;
  readonly nudge: (dx: number, dy: number) => void;
  readonly breakApart: () => void;
  readonly join: () => void;
  readonly toLines: () => void;
  readonly toCurves: () => void;
}
