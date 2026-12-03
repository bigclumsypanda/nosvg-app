import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";
import { COLOR_PATTERN, MAX_TEXT_VALUE_LENGTH, STEP_EPSILON } from "../Config/ParameterAttributeSets";
import { ParameterIssueFactory } from "./ParameterIssueFactory";
import { ParameterValidationError } from "./ParameterValidationError";

export class ParameterValuePolicy
{
  static isNumericKind(kind: ParameterKind): boolean
  {
    return kind === "number" || kind === "opacity";
  }

  static assertValueType(kind: ParameterKind, value: unknown): void
  {
    if (kind === "color" && (typeof value !== "string" || !COLOR_PATTERN.test(value))) {
      throw new Error("expected a #RRGGBB or #RRGGBBAA color");
    }

    if (kind === "enum" && typeof value !== "string") {
      throw new Error("expected an enum string");
    }

    if (kind === "text" && (typeof value !== "string" || value.length > MAX_TEXT_VALUE_LENGTH)) {
      throw new Error("expected a text string no longer than 4096 characters");
    }

    if (kind === "boolean" && typeof value !== "boolean") {
      throw new Error("expected a boolean");
    }

    if (ParameterValuePolicy.isNumericKind(kind) && (typeof value !== "number" || !Number.isFinite(value))) {
      throw new Error("expected a finite number");
    }
  }

  static coerceValue(kind: ParameterKind, rawValue: unknown): unknown
  {
    if (kind === "color" || kind === "enum" || kind === "text") {
      if (typeof rawValue !== "string") {
        throw new ParameterValidationError("parameter value is invalid", [
          ParameterIssueFactory.create("value", `expected a ${kind} string`, "invalid_value"),
        ]);
      }

      return rawValue;
    }

    if (kind === "boolean") {
      if (typeof rawValue === "boolean") {
        return rawValue;
      }

      if (rawValue === "true") {
        return true;
      }

      if (rawValue === "false") {
        return false;
      }

      throw new ParameterValidationError("parameter value is invalid", [
        ParameterIssueFactory.create("value", "expected a boolean", "invalid_value"),
      ]);
    }

    if (typeof rawValue === "number") {
      if (Number.isFinite(rawValue)) {
        return rawValue;
      }
    } else if (typeof rawValue === "string" && rawValue.trim() !== "") {
      const parsed = Number(rawValue);

      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }

    throw new ParameterValidationError("parameter value is invalid", [
      ParameterIssueFactory.create("value", "expected a finite number", "invalid_value"),
    ]);
  }

  static applyNumericConstraints(parameter: Pick<ParameterDef, "id" | "kind" | "constraints">, value: unknown): unknown
  {
    if (!ParameterValuePolicy.isNumericKind(parameter.kind) || typeof value !== "number") {
      return value;
    }

    const constraints = parameter.constraints;
    let result = value;

    if (parameter.kind === "opacity" && (result < 0 || result > 1)) {
      if (constraints?.clamp === true) {
        result = Math.min(1, Math.max(0, result));
      } else {
        throw ParameterValuePolicy.rangeError(parameter, "opacity must be in [0, 1]");
      }
    }

    if (constraints === undefined) {
      return result;
    }

    if (constraints.min !== undefined && result < constraints.min) {
      if (constraints.clamp === true) {
        result = constraints.min;
      } else {
        throw ParameterValuePolicy.rangeError(parameter, "below min");
      }
    }

    if (constraints.max !== undefined && result > constraints.max) {
      if (constraints.clamp === true) {
        result = constraints.max;
      } else {
        throw ParameterValuePolicy.rangeError(parameter, "above max");
      }
    }

    if (constraints.step !== undefined) {
      const origin = constraints.min ?? 0;
      const steps = (result - origin) / constraints.step;

      if (Math.abs(steps - Math.round(steps)) > STEP_EPSILON) {
        throw ParameterValuePolicy.rangeError(parameter, `must align to step ${constraints.step}`);
      }
    }

    return result;
  }

  private static rangeError(parameter: Pick<ParameterDef, "id" | "kind" | "constraints">, reason: string): ParameterValidationError
  {
    return new ParameterValidationError(`parameter '${parameter.id}' value is invalid`, [
      ParameterIssueFactory.create("value", reason, "invalid_value"),
    ]);
  }
}
