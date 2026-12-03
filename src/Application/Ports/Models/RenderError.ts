import type { RenderWarning } from "@/Application/Ports/Interfaces/RenderWarning";
import type { RenderErrorCode } from "@/Application/Ports/Types/RenderErrorCode";

export class RenderError extends Error
{
  readonly code: RenderErrorCode;
  readonly warnings: readonly RenderWarning[];

  constructor(code: RenderErrorCode, message: string, warnings: readonly RenderWarning[] = [])
  {
    super(message);
    this.name = "RenderError";
    this.code = code;
    this.warnings = warnings;
  }
}
