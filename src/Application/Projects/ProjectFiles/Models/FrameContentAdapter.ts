import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import type { FrameContent } from "@/Domain/Project/Interfaces/FrameContent";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

export class FrameContentAdapter
{
  readonly engine: TransactionEngine;
  private lastContent: FrameContent;

  constructor(content: FrameContent)
  {
    this.engine = new TransactionEngine({
      artwork: content.artwork,
      manifest: content.manifest,
      preview: content.preview,
      references: { ...content.references },
      revision: 1,
    });

    this.lastContent = content;
  }

  sync(content: FrameContent): boolean
  {
    if (content === this.lastContent) {
      return false;
    }

    this.lastContent = content;

    this.engine.adopt({
      artwork: content.artwork,
      manifest: content.manifest,
      preview: content.preview,
      references: { ...content.references },
    });

    return true;
  }

  toContent(previous: FrameContent): FrameContent
  {
    const snapshot = this.engine.snapshot(previous.manifest.document.uuid as DocumentId);

    const content: FrameContent = {
      artwork: snapshot.artwork,
      manifest: snapshot.manifest,
      preview: snapshot.preview,
      references: snapshot.references,
    };

    this.lastContent = content;

    return content;
  }
}
