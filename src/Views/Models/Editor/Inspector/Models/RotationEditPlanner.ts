import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { TransformDelta } from "@/Domain/Geometry/Interfaces/TransformDelta";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { TransformManipulation } from "@/Domain/Geometry/Models/TransformManipulation";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import { ROTATION_EPSILON_DEGREES } from "../Config/GeometryEpsilon";
import type { MixedValue } from "../Types/MixedValue";
import { MixedValueGuard } from "./MixedValueGuard";
import { SelectionModelFactory } from "./SelectionModelFactory";
import { TransformMeasurement } from "./TransformMeasurement";

export class RotationEditPlanner
{
  static operations(session: EditorSession, roots: readonly SemanticNode[], degrees: number, current: MixedValue<number>): readonly DocumentOperation[]
  {
    const tree = session.engine.treeState().artwork;

    if (!MixedValueGuard.is(current)) {
      const delta = TransformMeasurement.normalizeDegrees(degrees - current);

      return Math.abs(delta) <= ROTATION_EPSILON_DEGREES ? [] : TransformManipulation.operations(tree, RotationEditPlanner.selectionOf(session, roots), RotationEditPlanner.turn(tree, roots, delta));
    }

    return roots.flatMap((root) => {
      const delta = TransformMeasurement.normalizeDegrees(degrees - TransformMeasurement.readComponents(tree, root.path).rotation);

      return Math.abs(delta) <= ROTATION_EPSILON_DEGREES ? [] : TransformManipulation.operations(tree, RotationEditPlanner.selectionOf(session, [root]), RotationEditPlanner.turn(tree, [root], delta));
    });
  }

  private static turn(tree: SvgTree, roots: readonly SemanticNode[], degrees: number): TransformDelta
  {
    const only = roots.length === 1 ? roots[0] : undefined;
    const pivot = only === undefined ? null : BoundsMeasure.ownCenter(tree, only.path);

    return pivot === null ? { rotation: degrees } : { rotation: degrees, pivot };
  }

  private static selectionOf(session: EditorSession, roots: readonly SemanticNode[]): NonNullable<ReturnType<typeof SelectionModelFactory.transformContext>>["selection"]
  {
    const context = SelectionModelFactory.transformContext(session, roots.map((root) => root.id));

    if (context === null) {
      throw new RangeError("the selection cannot be rotated");
    }

    return context.selection;
  }
}
