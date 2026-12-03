export interface LayerSorting
{
  readonly layer: string;
  readonly order: number;
  readonly ownLayer: string | null;
  readonly ownOrder: number | null;
}
