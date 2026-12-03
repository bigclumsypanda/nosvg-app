import type { NormalizeContext } from "./NormalizeContext";
import type { SvgSanitizeError } from "./SvgSanitizeError";
import type { SvgSanitizeWarning } from "./SvgSanitizeWarning";

export interface SvgIdNormalizeInput
{
  readonly value: string;
  readonly location: string;
  readonly elementName: string;
  readonly warnings: SvgSanitizeWarning[];
  readonly errors: SvgSanitizeError[];
  readonly context: NormalizeContext;
}
