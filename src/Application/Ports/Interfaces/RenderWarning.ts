import type { RenderWarningCode } from "@/Application/Ports/Types/RenderWarningCode";

export interface RenderWarning
{
  readonly code: RenderWarningCode;
  readonly message: string;
}
