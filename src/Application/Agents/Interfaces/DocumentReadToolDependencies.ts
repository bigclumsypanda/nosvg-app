import type { SemanticSubtreeExtractionService } from "@/Application/Documents/Interfaces/SemanticSubtreeExtractionService";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import type { DocumentReadDiagnostics } from "./DocumentReadDiagnostics";
import type { DocumentReadSource } from "./DocumentReadSource";

export interface DocumentReadToolDependencies
{
  readonly source: DocumentReadSource;
  readonly renderer: RendererAccessPort;
  readonly extraction?: SemanticSubtreeExtractionService;
  readonly sortingLayers?: () => readonly SortingLayer[];
  readonly selection?: () => readonly string[];
  readonly now?: () => number;
  readonly onDiagnostics?: (diagnostic: DocumentReadDiagnostics) => void;
}
