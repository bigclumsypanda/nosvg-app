import type { RenderWarning } from "@/Application/Ports/Interfaces/RenderWarning";

export type RenderLayerSurfaceResult = RenderLayerSurfaceContent | RenderLayerSurfaceEmpty;

export interface RenderLayerSurfaceContent
{
  readonly kind: "content";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly bytes: Uint8Array;
  readonly encoding: "png" | "rgba8";
  readonly revision?: number;
  readonly warnings?: readonly RenderWarning[];
}

export interface RenderLayerSurfaceEmpty
{
  readonly kind: "empty";
  readonly revision?: number;
  readonly warnings?: readonly RenderWarning[];
}
