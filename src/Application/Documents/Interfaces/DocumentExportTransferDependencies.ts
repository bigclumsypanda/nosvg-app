import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

import type { SvgExportService } from "./SvgExportService";

export interface DocumentExportTransferDependencies
{
  readonly bridge: NativeBridge;
  readonly svgExporter: SvgExportService;
}
