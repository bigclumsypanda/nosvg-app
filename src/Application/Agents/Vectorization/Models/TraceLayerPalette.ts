import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceColorTarget } from "../Interfaces/TraceColorTarget";
import type { TraceLayerColor } from "../Interfaces/TraceLayerColor";
import type { TracePlannedLayer } from "../Interfaces/TracePlannedLayer";
import { TraceColorSpace } from "./TraceColorSpace";
import { TraceRegionMarkup } from "./TraceRegionMarkup";

export class TraceLayerPalette
{
  readonly colors: readonly TraceLayerColor[];
  readonly snaps: ReadonlyMap<string, string>;

  private constructor(colors: readonly TraceLayerColor[])
  {
    this.colors = colors;

    this.snaps = new Map(
      colors.flatMap((entry) => entry.targets.filter((target) => target.color !== entry.color).map((target) => [TraceRegionMarkup.snapKey(target.region, target.color), entry.color] as const)),
    );
  }

  static of(handle: string, layer: TracePlannedLayer): TraceLayerPalette
  {
    const targets = TraceLayerPalette.targets(handle, layer);
    const colors: TraceLayerColor[] = [];

    for (const shade of TraceLayerPalette.shades(targets)) {
      const index = colors.findIndex((entry) => TraceColorSpace.difference(entry.color, shade.color) <= VECTORIZATION_LIMITS.colorMergeDeltaE);
      const joined = colors[index];

      if (joined === undefined) {
        colors.push(shade);
        continue;
      }

      colors[index] = { ...joined, area: joined.area + shade.area, targets: [...joined.targets, ...shade.targets] };
    }

    return new TraceLayerPalette(colors.sort((left, right) => right.area - left.area));
  }

  private static targets(handle: string, layer: TracePlannedLayer): TraceColorTarget[]
  {
    return layer.regions.map((region) => ({
      region: region.id,
      element: TraceRegionMarkup.elementId(handle, region.id),
      color: TraceRegionMarkup.paintOf(region, layer.group, layer.regions),
      area: region.areaPct,
    }));
  }

  private static shades(targets: readonly TraceColorTarget[]): TraceLayerColor[]
  {
    const byColor = new Map<string, TraceLayerColor>();

    for (const target of targets) {
      const entry = byColor.get(target.color) ?? { color: target.color, area: 0, targets: [] };

      byColor.set(target.color, { ...entry, area: entry.area + target.area, targets: [...entry.targets, target] });
    }

    return [...byColor.values()].sort((left, right) => right.area - left.area);
  }
}
