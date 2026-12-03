import type { RenderFontConfig } from "@/Application/Ports/Interfaces/RenderFontConfig";

export interface RenderLayerSurfaceRequest
{
  readonly svg: string;
  readonly sanitized: boolean;
  readonly revision: number;
  readonly width: number;
  readonly height: number;
  readonly encoding: "png" | "rgba8";
  readonly fonts?: RenderFontConfig;
  readonly jobId?: string;
  readonly signal?: AbortSignal;
}
