import type { ExportProgressListener } from "../Types/ExportProgressListener";
import type { DocumentSnapshot } from "./DocumentSnapshot";

export interface SvgExportRequest
{
  readonly snapshot: DocumentSnapshot;
  readonly suggestedName?: string;
  readonly suggestedDirectory?: string;
  readonly signal?: AbortSignal;
  readonly isCurrent?: () => boolean;
  readonly onProgress?: ExportProgressListener;
}
