import type { MentionableLayer } from "../Interfaces/MentionableLayer";
import type { MentionContext } from "../Interfaces/MentionContext";
import type { MentionItem } from "../Interfaces/MentionItem";
import type { MentionProvider } from "../Interfaces/MentionProvider";
import type { MentionResolution } from "../Interfaces/MentionResolution";

export class LayerMentionProvider implements MentionProvider
{
  readonly type = "layer";

  private readonly layers: readonly MentionableLayer[];

  constructor(layers: readonly MentionableLayer[])
  {
    this.layers = [...layers];
  }

  list(context: MentionContext): readonly MentionItem[]
  {
    return this.layers.filter((layer) => layer.packId === context.packId).map((layer) => LayerMentionProvider.toItem(layer));
  }

  resolve(id: string, context: MentionContext): MentionResolution | null
  {
    const layer = this.layers.find((candidate) => candidate.id === id);

    if (layer === undefined) {
      return null;
    }

    return { item: LayerMentionProvider.toItem(layer), inScope: layer.packId === context.packId };
  }

  private static toItem(layer: MentionableLayer): MentionItem
  {
    return {
      type: "layer",
      id: layer.id,
      label: layer.path.join(" / "),
      description: layer.description ?? layer.name,
    };
  }
}
