import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

export interface McpExportTarget
{
  readonly frameId: string | null;
  readonly name: string;
  readonly revision: number;
  readonly artwork: string;
  readonly manifest: NoSvgManifest;
  readonly sortingLayers: readonly SortingLayer[];
  readonly background: RenderBackground;
}
