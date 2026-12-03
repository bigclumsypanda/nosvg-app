import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface CanvasResult
{
  readonly canvas: NoSvgManifest["canvas"];
  readonly warnings: readonly string[];
}
