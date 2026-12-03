export interface LayerTreeItem
{
  readonly id: string;
  readonly name: string;
  readonly tags: readonly string[];
  readonly locked: boolean;
  readonly visible: boolean;
  readonly semanticType: "group" | "layer";
  // Empty array, not null, for a childless group: React Arborist only allows drops on internal nodes.
  readonly children: readonly LayerTreeItem[] | null;
}
