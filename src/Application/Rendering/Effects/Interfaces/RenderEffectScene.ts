export interface RenderEffectScene
{
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  readonly artwork: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly viewBox: { readonly minX: number; readonly minY: number; readonly width: number; readonly height: number };
}
