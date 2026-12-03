import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";
import type { SvgIngestService } from "@/Application/Documents/Interfaces/SvgIngestService";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";

import type { ChatAttachmentFrameTarget } from "../Types/ChatAttachmentFrameTarget";
import type { ChatAttachmentEntry } from "./ChatAttachmentEntry";

export interface ChatAttachmentToolDependencies
{
  readonly attachments: () => readonly ChatAttachmentEntry[];
  readonly loadSource: (attachmentId: string) => Promise<ChatAttachmentSourceRecord | null>;
  readonly magnifier: PictureMagnifier;
  readonly ingest: SvgIngestService;
  readonly frame: (explicitFrameId: string | undefined) => ChatAttachmentFrameTarget;
  readonly noteFrameCommit?: (frameId: string, summary: string) => void;
}
