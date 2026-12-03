import { CANVAS_MEASURE_CONFIG } from "./Config/CanvasMeasureConfig";
import type { RulerAxis } from "./Interfaces/RulerAxis";
import type { RulerTick } from "./Interfaces/RulerTick";

export class RulerTicks
{
  static majorStep(unitPx: number): number
  {
    const minimum = CANVAS_MEASURE_CONFIG.minLabelSpacingPx / Math.max(unitPx, Number.EPSILON);
    const magnitude = 10 ** Math.floor(Math.log10(minimum));

    for (const factor of [1, 2, 5, 10]) {
      if (factor * magnitude >= minimum) {
        return factor * magnitude;
      }
    }

    return 10 * magnitude;
  }

  static compute(axis: RulerAxis): readonly RulerTick[]
  {
    if (axis.unitPx <= 0 || axis.length <= 0) {
      return [];
    }

    const divisions = CANVAS_MEASURE_CONFIG.minorDivisions;
    const major = RulerTicks.majorStep(axis.unitPx);
    const minor = major / divisions;
    const first = Math.ceil(-axis.origin / axis.unitPx / minor);
    const last = Math.floor((axis.length - axis.origin) / axis.unitPx / minor);
    const count = Math.min(last - first + 1, CANVAS_MEASURE_CONFIG.maxTicks);
    const ticks: RulerTick[] = [];

    for (let offset = 0; offset < count; offset += 1) {
      const index = first + offset;
      const value = RulerTicks.clean(index * minor);
      ticks.push({ value, px: axis.origin + value * axis.unitPx, major: index % divisions === 0 });
    }

    return ticks;
  }

  static format(value: number): string
  {
    return String(RulerTicks.clean(Math.round(value * 100) / 100));
  }

  private static clean(value: number): number
  {
    const rounded = Number(value.toPrecision(12));

    return rounded === 0 ? 0 : rounded;
  }
}
