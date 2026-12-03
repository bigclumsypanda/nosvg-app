export interface RenderEffectLayer
{
  readonly id: string;
  readonly name: string;
  readonly depth: number;
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}
