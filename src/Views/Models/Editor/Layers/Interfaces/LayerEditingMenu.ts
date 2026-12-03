export interface LayerEditingMenu
{
  readonly blockedReason: (frameId: string, layerId: string) => string | null;
  readonly edit: (frameId: string, layerId: string) => void;
  readonly vectorize?: { readonly available: (frameId: string, layerId: string) => boolean; readonly open: (frameId: string, layerId: string) => void };
}
