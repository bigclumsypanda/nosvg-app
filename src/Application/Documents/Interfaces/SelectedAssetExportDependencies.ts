import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";

import type { ExportJob } from "./ExportJob";
import type { SemanticSubtreeExtractionService } from "./SemanticSubtreeExtractionService";

export interface SelectedAssetExportDependencies
{
  readonly extraction: SemanticSubtreeExtractionService;
  readonly dependencies: {
    readonly files: DocumentFilesPort;
    readonly renderer: RendererAccessPort;
  };
  readonly startJob: () => ExportJob;
}
