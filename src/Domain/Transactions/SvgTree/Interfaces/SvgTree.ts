import type { SvgElement } from "./SvgElement";

export interface SvgTree
{
  readonly root: SvgElement;
  readonly trailing: string;
}
