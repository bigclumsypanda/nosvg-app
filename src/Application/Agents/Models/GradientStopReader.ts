import { SVG_DEFINITION_CONFIG } from "../Config/SvgDefinitionToolConfig";
import type { GradientStop } from "../Interfaces/GradientStop";
import { ParameterColorNormalizer } from "../Parameters/Models/ParameterColorNormalizer";

export class GradientStopReader
{
  static read(value: unknown): readonly GradientStop[]
  {
    if (!Array.isArray(value)) {
      throw new Error("define_gradient: stops must be an array");
    }

    const { minStops, maxStops } = SVG_DEFINITION_CONFIG;

    if (value.length < minStops || value.length > maxStops) {
      throw new Error(`define_gradient: stops must contain ${minStops}..${maxStops} entries`);
    }

    const stops = value.map((entry, index) => GradientStopReader.readOne(entry, index));

    return [...stops].sort((left, right) => left.offset - right.offset);
  }

  private static readOne(entry: unknown, index: number): GradientStop
  {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error(`define_gradient: stops[${index}] must be an object`);
    }

    const record = entry as Record<string, unknown>;
    const offset = record["offset"];

    if (typeof offset !== "number" || !Number.isFinite(offset) || offset < 0 || offset > 1) {
      throw new Error(`define_gradient: stops[${index}].offset must be a number between 0 and 1`);
    }

    const rawColor = record["color"];

    if (typeof rawColor !== "string") {
      throw new Error(`define_gradient: stops[${index}].color must be a color string`);
    }

    const color = ParameterColorNormalizer.normalize(rawColor);

    if (color === null) {
      throw new Error(`define_gradient: stops[${index}].color '${rawColor}' is not a plain color`);
    }

    const opacity = record["opacity"];

    if (opacity === undefined) {
      return { offset, color };
    }

    if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
      throw new Error(`define_gradient: stops[${index}].opacity must be a number between 0 and 1`);
    }

    return { offset, color, opacity };
  }
}
