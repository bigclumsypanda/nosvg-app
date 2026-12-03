import type { ChildPath } from "../Types/ChildPath";
import type { SvgElement } from "./SvgElement";

export interface SvgElementMatch
{
  readonly node: SvgElement;
  readonly path: ChildPath;
}
