export interface LayerShapeEntry
{
  readonly id: string;
  readonly tag: string;
  readonly box: readonly number[] | null;
  readonly bytes: number;
  readonly parts?: number;
}
