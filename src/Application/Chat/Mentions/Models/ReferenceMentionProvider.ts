import type { MentionableReference } from "../Interfaces/MentionableReference";
import type { MentionContext } from "../Interfaces/MentionContext";
import type { MentionItem } from "../Interfaces/MentionItem";
import type { MentionProvider } from "../Interfaces/MentionProvider";
import type { MentionResolution } from "../Interfaces/MentionResolution";

export class ReferenceMentionProvider implements MentionProvider
{
  readonly type = "reference";

  private readonly references: readonly MentionableReference[];

  constructor(references: readonly MentionableReference[])
  {
    this.references = [...references];
  }

  list(context: MentionContext): readonly MentionItem[]
  {
    return this.references.filter((reference) => reference.projectId === context.projectId).map((reference) => ReferenceMentionProvider.toItem(reference));
  }

  resolve(id: string, context: MentionContext): MentionResolution | null
  {
    const reference = this.references.find((candidate) => candidate.id === id);

    if (reference === undefined) {
      return null;
    }

    return { item: ReferenceMentionProvider.toItem(reference), inScope: reference.projectId === context.projectId };
  }

  private static toItem(reference: MentionableReference): MentionItem
  {
    return {
      type: "reference",
      id: reference.id,
      label: reference.name,
      description: reference.description.length > 0 ? reference.description : `${reference.width}x${reference.height}`,
    };
  }
}
