import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

import type { ExportProgressListener } from "../Types/ExportProgressListener";
import type { DocumentSnapshot } from "./DocumentSnapshot";
import type { RasterExportSettings } from "./RasterExportSettings";

export interface PngExportRequest
{
  readonly snapshot: DocumentSnapshot;
  readonly settings?: RasterExportSettings;
  readonly width?: number;
  readonly height?: number;
  readonly aspectLocked?: boolean;
  readonly scalePreset?: "1x" | "2x";
  readonly padding?: number;
  readonly scale?: number;
  readonly background?: RenderBackground;
  readonly suggestedName?: string;
  readonly suggestedDirectory?: string;
  readonly signal?: AbortSignal;
  readonly isCurrent?: () => boolean;
  readonly onProgress?: ExportProgressListener;
}
