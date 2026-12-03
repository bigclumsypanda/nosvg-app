import type { ExportProgressListener } from "../Types/ExportProgressListener";
import type { DocumentSnapshot } from "./DocumentSnapshot";
import type { RasterExportSettings } from "./RasterExportSettings";

export interface LayeredExportRequest
{
  readonly snapshot: DocumentSnapshot;
  readonly layerIds: readonly string[];
  readonly settings?: RasterExportSettings;
  readonly width?: number;
  readonly height?: number;
  readonly aspectLocked?: boolean;
  readonly scalePreset?: "1x" | "2x";
  readonly padding?: number;
  readonly scale?: number;
  readonly suggestedName?: string;
  readonly suggestedDirectory?: string;
  readonly signal?: AbortSignal;
  readonly isCurrent?: () => boolean;
  readonly onProgress?: ExportProgressListener;
}
