import type { SvgIngestService } from "@/Application/Documents/Interfaces/SvgIngestService";

import type { ChatAttachmentFrameTarget } from "../Types/ChatAttachmentFrameTarget";
import type { ImageSourceResolution } from "../Types/ImageSourceResolution";

export interface ImageSourcePlacerDependencies
{
  readonly toolName: string;
  readonly commitSummary: string;
  readonly resolve: (input: Readonly<Record<string, unknown>>) => Promise<ImageSourceResolution>;
  readonly ingest: SvgIngestService;
  readonly frame: (explicitFrameId: string | undefined) => ChatAttachmentFrameTarget;
  readonly noteFrameCommit?: (frameId: string, summary: string) => void;
}
