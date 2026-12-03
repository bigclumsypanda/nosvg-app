import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";

export type PlaceableImageSource = Omit<ChatAttachmentSourceRecord, "attachmentId">;
