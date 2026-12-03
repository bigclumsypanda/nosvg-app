import { RENDER_EFFECT_LIMITS } from "../Config/RenderEffectLimits";
import type { RenderEffect } from "../Interfaces/RenderEffect";
import type { RenderEffectContext } from "../Interfaces/RenderEffectContext";
import type { RenderEffectScene } from "../Interfaces/RenderEffectScene";
import { LayerLabelsEffect } from "./LayerLabelsEffect";
import { MeasurementGridEffect } from "./MeasurementGridEffect";
import { ShapeHighlightEffect } from "./ShapeHighlightEffect";

export class RenderEffectPipeline
{
  private static readonly effects: readonly RenderEffect[] = [new MeasurementGridEffect(), new LayerLabelsEffect(), new ShapeHighlightEffect()];

  static schema(): Record<string, unknown>
  {
    const properties: Record<string, unknown> = { type: { type: "string", enum: RenderEffectPipeline.effects.map((effect) => effect.type) } };

    for (const effect of RenderEffectPipeline.effects) {
      Object.assign(properties, effect.properties);
    }

    return {
      type: "array",
      maxItems: RENDER_EFFECT_LIMITS.maxEffects,
      description: `Overlays on the image. ${RenderEffectPipeline.effects.map((effect) => effect.summary).join(" ")}`,
      items: { type: "object", properties, required: ["type"] },
    };
  }

  static validate(value: unknown): string | null
  {
    if (value === undefined) {
      return null;
    }

    if (!Array.isArray(value) || value.length > RENDER_EFFECT_LIMITS.maxEffects) {
      return `effects must be a list of at most ${RENDER_EFFECT_LIMITS.maxEffects} effects`;
    }

    for (const entry of value) {
      const options = RenderEffectPipeline.optionsOf(entry);
      const effect = options === null ? undefined : RenderEffectPipeline.effectOf(options["type"]);

      if (options === null || effect === undefined) {
        return `each effect needs a type: ${RenderEffectPipeline.effects.map((candidate) => candidate.type).join(", ")}`;
      }

      const issue = effect.validate(options);

      if (issue !== null) {
        return issue;
      }
    }

    return null;
  }

  static apply(
    scene: RenderEffectScene,
    value: unknown,
    context: RenderEffectContext = RenderEffectPipeline.noContext,
  ): { readonly scene: RenderEffectScene; readonly reports: readonly Readonly<Record<string, unknown>>[] }
  {
    let current = scene;
    const reports: Readonly<Record<string, unknown>>[] = [];

    for (const entry of Array.isArray(value) ? value : []) {
      const options = RenderEffectPipeline.optionsOf(entry);
      const effect = options === null ? undefined : RenderEffectPipeline.effectOf(options["type"]);

      if (options === null || effect === undefined) {
        continue;
      }

      const result = effect.apply(current, options, context);

      current = result.scene;
      reports.push(result.report);
    }

    return { scene: current, reports };
  }

  private static readonly noContext: RenderEffectContext = { layers: () => [] };

  private static effectOf(type: unknown): RenderEffect | undefined
  {
    return RenderEffectPipeline.effects.find((effect) => effect.type === type);
  }

  private static optionsOf(entry: unknown): Readonly<Record<string, unknown>> | null
  {
    return typeof entry === "object" && entry !== null && !Array.isArray(entry) ? entry as Readonly<Record<string, unknown>> : null;
  }
}
