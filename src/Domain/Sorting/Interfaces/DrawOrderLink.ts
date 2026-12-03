import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface DrawOrderLink
{
  readonly element: SvgElement;
  readonly pathKey: string;
}
