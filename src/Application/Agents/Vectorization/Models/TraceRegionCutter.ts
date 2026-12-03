import { PathBooleans } from "@/Domain/Editing/Models/PathBooleans";
import { PathFlattener } from "@/Domain/Editing/Models/PathFlattener";
import { PathModel } from "@/Domain/Editing/Models/PathModel";

export class TraceRegionCutter
{
  private static readonly SAMPLES = 8;

  static cut(d: string, cutters: readonly string[]): { readonly d: string; readonly removed: number }
  {
    if (cutters.length === 0) {
      return { d, removed: 0 };
    }

    const before = TraceRegionCutter.area(d);
    const left = PathBooleans.run([{ d, evenOdd: false }, ...cutters.map((cutter) => ({ d: cutter, evenOdd: false }))], "difference").join(" ").trim();
    const after = left.length === 0 ? 0 : TraceRegionCutter.area(left);
    const removed = before <= 0 ? 0 : Math.min(1, Math.max(0, 1 - after / before));

    return { d: left, removed: Math.round(removed * 100) / 100 };
  }

  static change(before: string, after: string): number
  {
    const area = TraceRegionCutter.area(before);

    if (area <= 0) {
      return 0;
    }

    const lost = PathBooleans.run([{ d: before, evenOdd: false }, { d: after, evenOdd: false }], "difference").join(" ");
    const gained = PathBooleans.run([{ d: after, evenOdd: false }, { d: before, evenOdd: false }], "difference").join(" ");
    const moved = (lost.trim().length === 0 ? 0 : TraceRegionCutter.area(lost)) + (gained.trim().length === 0 ? 0 : TraceRegionCutter.area(gained));

    return Math.round(Math.min(1, moved / area) * 100) / 100;
  }

  private static area(d: string): number
  {
    let signed = 0;

    for (const contour of PathModel.parse(d)) {
      const points = PathFlattener.flatten(contour, TraceRegionCutter.SAMPLES);

      for (const [index, point] of points.entries()) {
        const next = points[(index + 1) % points.length]!;

        signed += point.x * next.y - next.x * point.y;
      }
    }

    return Math.abs(signed) / 2;
  }
}
