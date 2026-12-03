import { FILE_MENTION_TYPE } from "../Config/FileMentionConfig";
import type { MentionableFile } from "../Interfaces/MentionableFile";
import type { MentionContext } from "../Interfaces/MentionContext";
import type { MentionItem } from "../Interfaces/MentionItem";
import type { MentionProvider } from "../Interfaces/MentionProvider";
import type { MentionResolution } from "../Interfaces/MentionResolution";

export class FileMentionProvider implements MentionProvider
{
  readonly type = FILE_MENTION_TYPE;

  private readonly files: readonly MentionableFile[];

  constructor(files: readonly MentionableFile[])
  {
    this.files = [...files];
  }

  list(context: MentionContext): readonly MentionItem[]
  {
    return this.files.filter((file) => file.projectId === context.projectId).map((file) => FileMentionProvider.toItem(file));
  }

  resolve(id: string, context: MentionContext): MentionResolution | null
  {
    const file = this.files.find((candidate) => candidate.id === id);

    if (file === undefined) {
      return null;
    }

    return { item: FileMentionProvider.toItem(file), inScope: file.projectId === context.projectId };
  }

  private static toItem(file: MentionableFile): MentionItem
  {
    return { type: FILE_MENTION_TYPE, id: file.id, label: file.name, description: file.kind };
  }
}
