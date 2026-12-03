import type { SortingLayerRow } from "./SortingLayerRow";

export interface SortingLayerListItemProps
{
  readonly row: SortingLayerRow;
  readonly disabled: boolean;
  readonly onRename: (name: string) => void;
  readonly onMoveFront: () => void;
  readonly onMoveBack: () => void;
  readonly onRemove: () => void;
}
