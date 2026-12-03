import type { RenderEffectContext } from "./RenderEffectContext";
import type { RenderEffectResult } from "./RenderEffectResult";
import type { RenderEffectScene } from "./RenderEffectScene";

export interface RenderEffect
{
  readonly type: string;
  readonly summary: string;
  readonly properties: Readonly<Record<string, unknown>>;
  validate(options: Readonly<Record<string, unknown>>): string | null;
  apply(scene: RenderEffectScene, options: Readonly<Record<string, unknown>>, context: RenderEffectContext): RenderEffectResult;
}
