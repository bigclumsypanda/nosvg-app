import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import type { ImageSourcePlacerDependencies } from "../../Interfaces/ImageSourcePlacerDependencies";
import type { ProjectFileToolDependencies } from "../../Interfaces/ProjectFileToolDependencies";
import type { VectorizationToolDependencies } from "./VectorizationToolDependencies";

export interface VectorizationToolContext extends VectorizationToolDependencies
{
  readonly scopeKey: string;
  readonly frames: Pick<ImageSourcePlacerDependencies, "frame" | "noteFrameCommit">;
  readonly projectFiles?: ProjectFileToolDependencies;
  readonly renderer: RendererAccessPort;
  readonly sortingLayers: () => readonly SortingLayer[];
}
