import type { ParameterConstraints } from "@/Domain/Document/Interfaces/ParameterConstraints";
import { STEP_EPSILON } from "@/Domain/Parameters/Config/ParameterAttributeSets";

import { NUMBER_RANGE_FAMILIES, NUMBER_RANGE_LIMITS } from "../Config/ParameterTargetRules";
import type { NumberRangeFamily } from "../Types/NumberRangeFamily";

export class ParameterRangeDeriver
{
  static derive(target: string, value: number, requested: Pick<ParameterConstraints, "min" | "max" | "step">): ParameterConstraints
  {
    const [derivedMin, derivedMax] = ParameterRangeDeriver.range(NUMBER_RANGE_FAMILIES.get(target) ?? "position", value);
    const min = Math.min(requested.min ?? derivedMin, value);
    const max = Math.max(requested.max ?? derivedMax, value);
    const step = requested.step;

    if (step === undefined || !ParameterRangeDeriver.aligned(value, min, step)) {
      return { min, max };
    }

    return { min, max, step };
  }

  private static range(family: NumberRangeFamily, value: number): readonly [number, number]
  {
    switch (family) {
      case "unit":
        return [0, 1];

      case "angle":
        return [-NUMBER_RANGE_LIMITS.angle, NUMBER_RANGE_LIMITS.angle];

      case "scale":
        return [0, Math.max(NUMBER_RANGE_LIMITS.scaleMax, Math.ceil(value * 2))];

      case "length":
        return [0, Math.ceil(Math.max(value * 2, value + NUMBER_RANGE_LIMITS.lengthHeadroom))];

      case "position": {
        const span = Math.max(Math.abs(value), NUMBER_RANGE_LIMITS.positionSpan);

        return [Math.floor(value - span), Math.ceil(value + span)];
      }
    }
  }

  private static aligned(value: number, min: number, step: number): boolean
  {
    if (!(step > 0)) {
      return false;
    }

    const steps = (value - min) / step;

    return Math.abs(steps - Math.round(steps)) <= STEP_EPSILON;
  }
}
