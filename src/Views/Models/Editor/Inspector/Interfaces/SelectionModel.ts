import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import type { TransformSelection } from "@/Domain/Geometry/Interfaces/TransformSelection";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";

import type { MixedValue } from "../Types/MixedValue";

export interface SelectionModel
{
  readonly key: string;
  readonly roots: readonly SemanticNode[];
  readonly stale: boolean;
  readonly bounds: Rect | null;
  readonly transformSelection: TransformSelection | null;
  readonly opacity: MixedValue<number>;
  readonly visible: MixedValue<boolean>;
  readonly locked: MixedValue<boolean>;
  readonly scales: { readonly x: MixedValue<number>; readonly y: MixedValue<number> };
  readonly rotation: MixedValue<number>;
}
