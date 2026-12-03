import type { MentionItem } from "./MentionItem";

export interface MentionResolution
{
  readonly item: MentionItem;
  readonly inScope: boolean;
}
