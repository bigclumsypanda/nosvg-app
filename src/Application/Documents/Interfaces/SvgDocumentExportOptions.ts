import type { ExportProgressListener } from "../Types/ExportProgressListener";
import type { DocumentSnapshot } from "./DocumentSnapshot";

export interface SvgDocumentExportOptions
{
  readonly snapshot?: DocumentSnapshot;
  readonly suggestedName?: string;
  readonly signal?: AbortSignal;
  readonly isCurrent?: () => boolean;
  readonly onProgress?: ExportProgressListener;
}
