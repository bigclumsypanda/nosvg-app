import type { ChatAttachmentSourceRecord } from "./ChatAttachmentSourceRecord";

export interface ChatAttachmentSourceRepository
{
  save(sessionId: string, source: ChatAttachmentSourceRecord, createdAt: string): Promise<void>;
  get(sessionId: string, attachmentId: string): Promise<ChatAttachmentSourceRecord | null>;
  copy(fromSessionId: string, toSessionId: string): Promise<void>;
  deleteForSession(sessionId: string): Promise<void>;
}
