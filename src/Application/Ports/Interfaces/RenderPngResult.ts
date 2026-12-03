import type { RenderWarning } from "@/Application/Ports/Interfaces/RenderWarning";

export interface RenderPngResult
{
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly revision?: number;
  readonly engineCompatibilityKey?: string;
  readonly warnings?: readonly RenderWarning[];
}
