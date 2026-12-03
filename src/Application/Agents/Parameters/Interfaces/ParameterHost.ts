import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface ParameterHost
{
  readonly layerId: string;
  readonly root: SvgElement;
  readonly shapeId: string | null;
}
