import type { AlignEdge } from "@/Domain/Editing/Types/AlignEdge";
import type { BooleanOperationKind } from "@/Domain/Editing/Types/BooleanOperationKind";
import type { DropPlacement } from "@/Domain/Editing/Types/DropPlacement";
import type { FlipAxis } from "@/Domain/Editing/Types/FlipAxis";
import type { PaintProperty } from "@/Domain/Editing/Types/PaintProperty";
import type { ZOrderMove } from "@/Domain/Editing/Types/ZOrderMove";

export interface DrawingCommands
{
  readonly selectAll: () => void;
  readonly copy: () => void;
  readonly cut: () => void;
  readonly paste: () => void;
  readonly canPaste: () => boolean;
  readonly duplicate: () => void;
  readonly remove: () => void;
  readonly reorder: (move: ZOrderMove) => void;
  readonly flip: (axis: FlipAxis) => void;
  readonly group: () => void;
  readonly ungroup: () => void;
  readonly toPath: () => void;
  readonly combine: () => void;
  readonly breakApart: () => void;
  readonly boolean: (kind: BooleanOperationKind) => void;
  readonly simplify: () => void;
  readonly align: (edge: AlignEdge) => void;
  readonly nudge: (dx: number, dy: number) => void;
  readonly setPaint: (property: PaintProperty, value: string | null) => void;
  readonly setVisible: (key: string, visible: boolean) => void;
  readonly toggleLocked: (key: string) => void;
  readonly rename: (key: string, label: string) => void;
  readonly drop: (key: string, targetKey: string, placement: DropPlacement) => void;
}
