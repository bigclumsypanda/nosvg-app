import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import type { FilterKind } from "../Types/FilterKind";

export interface FilterDefinitionRequest
{
  readonly id: string;
  readonly kind: FilterKind;
  readonly blur: number;
  readonly offset?: { readonly x: number; readonly y: number };
  readonly color?: string;
  readonly opacity?: number;
  readonly region?: Rect;
}
