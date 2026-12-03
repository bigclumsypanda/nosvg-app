import { MEASUREMENT_GRID_CONFIG } from "../Config/MeasurementGridConfig";

export class MeasurementGridAxis
{
  static niceStep(rough: number): number
  {
    if (!Number.isFinite(rough) || rough <= 0) {
      return 1;
    }

    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const fraction = rough / magnitude;
    let nice = 10;

    if (fraction <= 1) {
      nice = 1;
    } else if (fraction <= 2) {
      nice = 2;
    } else if (fraction <= 5) {
      nice = 5;
    }

    return nice * magnitude;
  }

  static effectiveStep(requested: number | undefined, pixelsPerUnit: number): number
  {
    const base = requested ?? MeasurementGridAxis.niceStep(MEASUREMENT_GRID_CONFIG.targetLinePx / pixelsPerUnit);
    const multiple = Math.max(1, Math.ceil(MEASUREMENT_GRID_CONFIG.minLinePx / (base * pixelsPerUnit)));

    return base * multiple;
  }

  static labelEvery(step: number, pixelsPerUnit: number): number
  {
    return Math.max(1, Math.ceil(MEASUREMENT_GRID_CONFIG.minLabelPx / (step * pixelsPerUnit)));
  }

  static values(min: number, length: number, step: number): readonly number[]
  {
    const values: number[] = [];
    const first = Math.ceil((min - 1e-9) / step);
    const last = Math.floor((min + length + 1e-9) / step);

    for (let index = first; index <= last; index += 1) {
      values.push(MeasurementGridAxis.clean(index * step));
    }

    return values;
  }

  static format(value: number): string
  {
    return String(MeasurementGridAxis.clean(value));
  }

  private static clean(value: number): number
  {
    return Math.round(value * 1e6) / 1e6;
  }
}
