import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";

import type { SvgIngestService } from "./SvgIngestService";

export interface SvgImportDependencies
{
  readonly ingest: SvgIngestService;
  readonly renderer: RendererAccessPort;
}
