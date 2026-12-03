import type { McpExportFormat } from "../Types/McpExportFormat";
import type { McpExportTarget } from "./McpExportTarget";

export interface McpExportRequest
{
  readonly target: McpExportTarget;
  readonly layerId: string | null;
  readonly format: McpExportFormat;
  readonly width?: number;
  readonly height?: number;
  readonly signal?: AbortSignal;
  readonly isCurrent?: () => boolean;
}
