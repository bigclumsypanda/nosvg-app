import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";
import type { ChatAttachmentSourceRepository } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRepository";

export class ChatAttachmentSourceStore
{
  private readonly repository: ChatAttachmentSourceRepository | null;
  private readonly staged = new Map<string, ChatAttachmentSourceRecord>();

  constructor(repository: ChatAttachmentSourceRepository | null)
  {
    this.repository = repository;
  }

  stage(source: ChatAttachmentSourceRecord): void
  {
    this.staged.set(source.attachmentId, source);
  }

  async commit(sessionId: string, attachmentIds: readonly string[], createdAt: string): Promise<void>
  {
    if (this.repository === null) {
      return;
    }

    for (const attachmentId of attachmentIds) {
      const source = this.staged.get(attachmentId);

      if (source !== undefined) {
        await this.repository.save(sessionId, source, createdAt);
      }
    }
  }

  async load(sessionId: string, attachmentId: string): Promise<ChatAttachmentSourceRecord | null>
  {
    const staged = this.staged.get(attachmentId);

    if (staged !== undefined) {
      return staged;
    }

    return (await this.repository?.get(sessionId, attachmentId)) ?? null;
  }

  async copy(fromSessionId: string, toSessionId: string): Promise<void>
  {
    await this.repository?.copy(fromSessionId, toSessionId);
  }
}
