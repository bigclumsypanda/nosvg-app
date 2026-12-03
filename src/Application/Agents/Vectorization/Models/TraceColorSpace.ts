import { differenceCiede2000, differenceEuclidean, modeLab65, modeRgb, nearest, useMode as registerMode } from "culori/fn";
import type { Lab65 } from "culori/fn";

import { TRACE_COLOR_NAMES } from "../Config/TraceColorNames";

export class TraceColorSpace
{
  private static readonly toLab = TraceColorSpace.register();
  private static readonly ciede2000 = differenceCiede2000();

  private static readonly nearestSwatch = nearest(
    [...TRACE_COLOR_NAMES],
    differenceEuclidean("rgb"),
    (swatch) => ({ mode: "rgb", r: swatch.rgb[0] / 255, g: swatch.rgb[1] / 255, b: swatch.rgb[2] / 255 }),
  );

  static difference(left: string, right: string): number
  {
    return TraceColorSpace.ciede2000(left, right);
  }

  static lab(hex: string): Lab65
  {
    return TraceColorSpace.toLab(hex);
  }

  static swatch(hex: string): (typeof TRACE_COLOR_NAMES)[number]
  {
    return TraceColorSpace.nearestSwatch(hex, 1)[0] ?? TRACE_COLOR_NAMES[0]!;
  }

  // culori's tree-shakable build parses and converts only the modes registered with it.
  private static register(): (hex: string) => Lab65
  {
    registerMode(modeRgb);

    const convert = registerMode(modeLab65);

    return (hex) => convert(hex) ?? { mode: "lab65", l: 0, a: 0, b: 0 };
  }
}
