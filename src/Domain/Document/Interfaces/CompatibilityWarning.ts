import type { WarningCode } from "../Types/WarningCode";

export interface CompatibilityWarning
{
  code: WarningCode;
  message: string;
}
