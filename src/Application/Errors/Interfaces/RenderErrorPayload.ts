import type { RenderWarning } from "@/Application/Ports/Interfaces/RenderWarning";
import type { RenderErrorCode } from "@/Application/Ports/Types/RenderErrorCode";

export interface RenderErrorPayload
{
  readonly kind: "render";
  readonly code: RenderErrorCode;
  readonly message: string;
  readonly warnings?: readonly RenderWarning[];
}
