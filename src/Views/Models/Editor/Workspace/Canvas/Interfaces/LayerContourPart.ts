export interface LayerContourPart
{
  readonly path: Path2D;
  readonly filled: boolean;
  readonly strokeWidth: number;
  readonly clips: readonly Path2D[];
}
