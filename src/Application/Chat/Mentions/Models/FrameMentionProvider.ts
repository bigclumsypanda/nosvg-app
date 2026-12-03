import type { MentionableFrame } from "../Interfaces/MentionableFrame";
import type { MentionContext } from "../Interfaces/MentionContext";
import type { MentionItem } from "../Interfaces/MentionItem";
import type { MentionProvider } from "../Interfaces/MentionProvider";
import type { MentionResolution } from "../Interfaces/MentionResolution";

export class FrameMentionProvider implements MentionProvider
{
  readonly type = "frame";

  private readonly frames: readonly MentionableFrame[];

  constructor(frames: readonly MentionableFrame[])
  {
    this.frames = [...frames];
  }

  list(context: MentionContext): readonly MentionItem[]
  {
    const items: MentionItem[] = [];

    for (const frame of this.frames) {
      if (frame.packId !== context.packId) {
        continue;
      }

      items.push({
        type: "frame",
        id: frame.id,
        label: frame.name,
        description: `${Math.round(frame.width)}x${Math.round(frame.height)}`,
      });
    }

    return items;
  }

  resolve(id: string, context: MentionContext): MentionResolution | null
  {
    const frame = this.frames.find((candidate) => candidate.id === id);

    if (frame === undefined) {
      return null;
    }

    const item: MentionItem = {
      type: "frame",
      id: frame.id,
      label: frame.name,
      description: `${Math.round(frame.width)}x${Math.round(frame.height)}`,
    };

    return { item, inScope: frame.packId === context.packId };
  }
}
