import type { MentionContext } from "./MentionContext";
import type { MentionItem } from "./MentionItem";
import type { MentionResolution } from "./MentionResolution";

export interface MentionProvider
{
  readonly type: string;
  list(context: MentionContext): readonly MentionItem[];
  resolve(id: string, context: MentionContext): MentionResolution | null;
}
