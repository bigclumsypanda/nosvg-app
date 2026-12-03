import type { RenderEffectLayer } from "./RenderEffectLayer";

export interface RenderEffectContext
{
  readonly layers: () => readonly RenderEffectLayer[];
}
