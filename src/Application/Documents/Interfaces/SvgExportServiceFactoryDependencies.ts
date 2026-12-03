import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";

import type { LayeredExportFormat } from "../Types/LayeredExportFormat";
import type { LayeredExportEncoder } from "./LayeredExportEncoder";
import type { SemanticSubtreeExtractionService } from "./SemanticSubtreeExtractionService";
import type { SvgIngestService } from "./SvgIngestService";

export interface SvgExportServiceFactoryDependencies
{
  readonly files: DocumentFilesPort;
  readonly ingest: SvgIngestService;
  readonly renderer: RendererAccessPort;
  readonly extraction?: SemanticSubtreeExtractionService;
  readonly layeredEncoders?: Partial<Record<LayeredExportFormat, LayeredExportEncoder>>;
}
