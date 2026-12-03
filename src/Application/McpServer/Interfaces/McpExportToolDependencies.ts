import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";

import type { McpExportTargetResult } from "../Types/McpExportTargetResult";
import type { McpProjectFileStore } from "./McpProjectFileStore";

export interface McpExportToolDependencies
{
  readonly renderer: RendererAccessPort;
  readonly resolveTarget: (frameId: string | undefined) => McpExportTargetResult;
  readonly store?: () => McpProjectFileStore | null;
}
