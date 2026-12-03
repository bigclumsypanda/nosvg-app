import type { ParameterRange } from "../Interfaces/ParameterRange";
import type { ParameterModel } from "../Types/ParameterModel";

export class ParameterValuePresenter
{
  static sliderValue(model: ParameterModel, min: number, max: number): number
  {
    if (model.mixed || typeof model.value !== "number" || !Number.isFinite(model.value)) {
      return min;
    }

    return Math.min(max, Math.max(min, model.value));
  }

  static range(model: ParameterModel): ParameterRange | null
  {
    const constraints = model.parameter.constraints;
    const isOpacity = model.parameter.kind === "opacity";
    const min = constraints?.min ?? (isOpacity ? 0 : undefined);
    const max = constraints?.max ?? (isOpacity ? 1 : undefined);

    return min === undefined || max === undefined || max <= min ? null : { min, max };
  }

  static step(model: ParameterModel, range: ParameterRange | null): number
  {
    const declared = model.parameter.constraints?.step;

    if (declared !== undefined && declared > 0) {
      return declared;
    }

    const span = range === null ? 100 : range.max - range.min;
    const target = span / 100;
    const magnitude = 10 ** Math.floor(Math.log10(target));
    const factor = [1, 2, 5, 10].find((candidate) => candidate * magnitude >= target) ?? 10;

    return factor * magnitude;
  }

  static snap(value: number, step: number, range: ParameterRange | null): number
  {
    const origin = range?.min ?? 0;
    const snapped = origin + Math.round((value - origin) / step) * step;
    const clamped = range === null ? snapped : Math.min(range.max, Math.max(range.min, snapped));

    return Number(clamped.toPrecision(12));
  }

  static display(model: ParameterModel): string
  {
    return model.mixed ? "" : ParameterValuePresenter.formatValue(model.value);
  }

  static formatValue(value: unknown): string
  {
    if (typeof value === "number") {
      return String(value);
    }

    if (typeof value === "boolean") {
      return value ? "true" : "false";
    }

    return typeof value === "string" ? value : "";
  }

  static errorMessage(reason: unknown, fallback: string): string
  {
    return reason instanceof Error && reason.message.length > 0 ? reason.message : fallback;
  }

  static inputId(model: ParameterModel): string
  {
    return `inspector-parameter-${model.id}`;
  }

  static status(model: ParameterModel, transientError: string | null): string
  {
    if (model.broken) {
      return "broken";
    }

    if (model.locked) {
      return "locked";
    }

    if (model.invalid || transientError !== null) {
      return "invalid";
    }

    if (model.mixed) {
      return "mixed";
    }

    return "valid";
  }
}
