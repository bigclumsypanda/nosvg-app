import type { SvgSanitizeError } from "./SvgSanitizeError";
import type { SvgSanitizeWarning } from "./SvgSanitizeWarning";

export interface SanitizedSvg
{
  readonly svg: string;
  readonly warnings: readonly SvgSanitizeWarning[];
  readonly errors: readonly SvgSanitizeError[];
}
