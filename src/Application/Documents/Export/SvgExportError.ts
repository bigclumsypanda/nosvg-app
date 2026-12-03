import type { SvgExportErrorCode } from "../Types/SvgExportErrorCode";

export class SvgExportError extends Error
{
  readonly warnings: readonly string[];
  readonly code: SvgExportErrorCode;

  constructor(message: string, warnings: readonly string[] = [], code: SvgExportErrorCode = "unknown")
  {
    super(message);
    this.name = "SvgExportError";
    this.warnings = warnings;
    this.code = code;
  }
}
