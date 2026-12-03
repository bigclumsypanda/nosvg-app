import type { SvgSanitizeWarningCode } from "../Types/SvgSanitizeWarningCode";

export interface SvgSanitizeWarning
{
  readonly code: SvgSanitizeWarningCode;
  readonly message: string;
}
