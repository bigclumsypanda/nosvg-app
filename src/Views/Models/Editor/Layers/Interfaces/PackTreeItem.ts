import type { LayerTreeItem } from "./LayerTreeItem";
import type { PackTreeItemKind } from "./PackTreeItemKind";

export interface PackTreeItem extends LayerTreeItem
{
  readonly kind: PackTreeItemKind;
  readonly frameId: string;
  readonly layerId: string | null;
  readonly detail: string | null;
  readonly sorting: string | null;
  readonly children: readonly PackTreeItem[] | null;
}
