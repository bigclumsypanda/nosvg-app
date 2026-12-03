import type { SvgComment } from "./SvgComment";
import type { SvgText } from "./SvgText";

export interface SvgElement
{
  readonly kind: "element";
  readonly name: string;
  readonly attrs: readonly (readonly [string, string])[];
  readonly children: readonly (SvgElement | SvgText | SvgComment)[];
}
