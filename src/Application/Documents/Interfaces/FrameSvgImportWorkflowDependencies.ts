import type { SvgIngestService } from "@/Application/Documents/Interfaces/SvgIngestService";
import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";

import type { SvgImportRequest } from "./SvgImportRequest";

export type FrameSvgImportWorkflowDependencies = {
  readonly bridge: DocumentFilesPort;
  readonly ingest: SvgIngestService;
  readonly projectFiles: OpenProjectFileService;
  readonly readSvgPath: (path: string) => Promise<SvgImportRequest>;
};
