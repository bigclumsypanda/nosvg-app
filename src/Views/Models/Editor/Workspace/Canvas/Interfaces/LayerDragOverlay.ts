export interface LayerDragOverlay
{
  readonly frameId: string;
  readonly without: string;
  readonly only: string;
  readonly matrix: { readonly a: number; readonly b: number; readonly c: number; readonly d: number; readonly e: number; readonly f: number };
}
