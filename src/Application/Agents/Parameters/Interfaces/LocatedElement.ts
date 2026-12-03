import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface LocatedElement
{
  readonly id: string;
  readonly node: SvgElement;
  readonly isLayerRoot: boolean;
  readonly ancestors: readonly SvgElement[];
}
