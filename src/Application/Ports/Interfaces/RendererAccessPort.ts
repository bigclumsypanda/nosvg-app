import type { RenderLayerSurfaceRequest } from "@/Application/Ports/Interfaces/RenderLayerSurfaceRequest";
import type { RenderLayerSurfaceResult } from "@/Application/Ports/Interfaces/RenderLayerSurfaceResult";
import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";

export interface RendererAccessPort
{
  renderPng(request: RenderPngRequest): Promise<RenderPngResult>;
  renderLayerSurface?(request: RenderLayerSurfaceRequest): Promise<RenderLayerSurfaceResult>;
  cancelRender?(jobId: string): Promise<void>;
  readonly engineCompatibilityKey?: string;
}
