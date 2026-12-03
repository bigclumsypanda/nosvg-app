import { FillRule, PathBoolean, PathBooleanOperation, pathFromPathData, pathToPathData } from "path-bool";

import type { BooleanOperand } from "../Interfaces/BooleanOperand";
import type { BooleanOperationKind } from "../Types/BooleanOperationKind";

export class PathBooleans
{
  static run(operands: readonly BooleanOperand[], kind: BooleanOperationKind): readonly string[]
  {
    const [bottom, ...rest] = operands;

    if (bottom === undefined || rest.length === 0) {
      return [];
    }

    switch (kind) {
      case "union":
        return PathBooleans.combine(operands, PathBooleanOperation.Union);

      case "intersection":
        return PathBooleans.combine(operands, PathBooleanOperation.Intersection);

      case "exclusion":
        return PathBooleans.combine(operands, PathBooleanOperation.Exclusion);

      case "difference":
        return PathBooleans.against(bottom, rest, PathBooleanOperation.Difference);

      case "division":
        return PathBooleans.against(bottom, rest, PathBooleanOperation.Division);
    }
  }

  private static combine(operands: readonly BooleanOperand[], operation: PathBooleanOperation): readonly string[]
  {
    const [first, ...rest] = operands;

    if (first === undefined) {
      return [];
    }

    let result: readonly string[] = [first.d];

    for (const operand of rest) {
      result = PathBooleans.pair({ d: result.join(" "), evenOdd: false }, operand, operation);
    }

    return result;
  }

  private static against(bottom: BooleanOperand, others: readonly BooleanOperand[], operation: PathBooleanOperation): readonly string[]
  {
    const cutter = others.length === 1 && others[0] !== undefined ? others[0] : { d: PathBooleans.combine(others, PathBooleanOperation.Union).join(" "), evenOdd: false };

    return PathBooleans.pair(bottom, cutter, operation);
  }

  private static pair(left: BooleanOperand, right: BooleanOperand, operation: PathBooleanOperation): readonly string[]
  {
    if (left.d.trim().length === 0 || right.d.trim().length === 0) {
      return operation === PathBooleanOperation.Intersection ? [] : [left.d, right.d].filter((d) => d.trim().length > 0);
    }

    try {
      const engine = new PathBoolean([
        { path: pathFromPathData(left.d), fillRule: left.evenOdd ? FillRule.EvenOdd : FillRule.NonZero },
        { path: pathFromPathData(right.d), fillRule: right.evenOdd ? FillRule.EvenOdd : FillRule.NonZero },
      ]);

      return engine.get(operation).map((path) => pathToPathData(path));
    } catch {
      return [left.d];
    }
  }
}
