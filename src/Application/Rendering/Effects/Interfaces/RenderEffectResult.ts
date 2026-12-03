import type { RenderEffectScene } from "./RenderEffectScene";

export interface RenderEffectResult
{
  readonly scene: RenderEffectScene;
  readonly report: Readonly<Record<string, unknown>>;
}
