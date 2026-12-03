import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import type { RecoveryService } from "@/Application/Persistence/Interfaces/RecoveryService";
import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";

import type { LayeredExportFormat } from "../Types/LayeredExportFormat";
import type { LayeredExportEncoder } from "./LayeredExportEncoder";
import type { SvgIngestService } from "./SvgIngestService";

export interface DocumentWorkflowDependencies
{
  readonly bridge: NativeBridge;
  readonly persistence: DatabaseService;
  readonly projectFiles: OpenProjectFileService;
  readonly ingest: SvgIngestService;
  readonly indexSink: DocumentIndexSink;
  readonly recovery?: RecoveryService;
  readonly layeredEncoders?: Partial<Record<LayeredExportFormat, LayeredExportEncoder>>;
}
