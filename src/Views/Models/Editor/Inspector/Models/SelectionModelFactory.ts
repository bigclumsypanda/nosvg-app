import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import type { TransformSelection } from "@/Domain/Geometry/Interfaces/TransformSelection";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { TransformManipulation } from "@/Domain/Geometry/Models/TransformManipulation";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { MIXED_VALUE } from "../Config/MixedValue";
import type { SelectionModel } from "../Interfaces/SelectionModel";
import type { MixedValue } from "../Types/MixedValue";
import { TransformMeasurement } from "./TransformMeasurement";

export class SelectionModelFactory
{
  static create(tree: SvgTree, roots: readonly SemanticNode[], selectedIds: readonly string[], validSelectionCount: number): SelectionModel
  {
    const stale = validSelectionCount !== selectedIds.length;
    const key = roots.map((root) => root.id).join("|");

    if (stale || roots.length === 0) {
      return {
        key,
        roots,
        stale,
        bounds: null,
        transformSelection: null,
        opacity: MIXED_VALUE,
        visible: MIXED_VALUE,
        locked: MIXED_VALUE,
        scales: { x: MIXED_VALUE, y: MIXED_VALUE },
        rotation: MIXED_VALUE,
      };
    }

    const bounds = SelectionModelFactory.safeBounds(tree, roots);

    const transformTargets = roots.map((root) => ({
      id: root.id,
      path: root.path,
      locked: root.locked,
    }));

    const transformSelection: TransformSelection | null = roots.some((root) => root.locked || !root.visible) || bounds === null ? null : TransformManipulation.selection(tree, transformTargets);
    const components = roots.map((root) => TransformMeasurement.readComponents(tree, root.path));
    const scaleX = components.some((component) => !component.compatible) ? MIXED_VALUE : SelectionModelFactory.aggregate(components.map((component) => component.scaleX));
    const scaleY = components.some((component) => !component.compatible) ? MIXED_VALUE : SelectionModelFactory.aggregate(components.map((component) => component.scaleY));
    const rotation = components.some((component) => !component.compatible) ? MIXED_VALUE : SelectionModelFactory.aggregate(components.map((component) => component.rotation));

    return {
      key,
      roots,
      stale,
      bounds,
      transformSelection,
      opacity: SelectionModelFactory.aggregate(roots.map((root) => TransformMeasurement.readOpacity(tree, root.path))),
      visible: SelectionModelFactory.aggregate(roots.map((root) => root.visible)),
      locked: SelectionModelFactory.aggregate(roots.map((root) => root.locked)),
      scales: {
        x: scaleX,
        y: scaleY,
      },
      rotation,
    };
  }

  static normalize(nodes: readonly SemanticNode[]): readonly SemanticNode[]
  {
    const unique = nodes.filter((node, index) => nodes.findIndex((candidate) => candidate.id === node.id) === index);

    return unique.filter((node) => !unique.some((candidate) => candidate.id !== node.id && SelectionModelFactory.isStrictAncestor(candidate.path, node.path)));
  }

  static transformContext(session: EditorSession, ids: readonly string[]): { readonly selection: TransformSelection; readonly bounds: Rect } | null
  {
    const state = session.engine.treeState();
    const tree = SemanticTreeProjector.project(state);
    const nodes = SelectionModelFactory.normalize(ids.map((id) => tree.byId.get(id)).filter((node): node is SemanticNode => node !== undefined));

    if (nodes.length !== ids.length || nodes.some((node) => node.locked || !node.visible)) {
      return null;
    }

    const bounds = SelectionModelFactory.safeBounds(state.artwork, nodes);

    if (bounds === null) {
      return null;
    }

    const selection = TransformManipulation.selection(state.artwork, nodes.map((node) => ({ id: node.id, path: node.path, locked: node.locked })));

    return selection === null ? null : { selection, bounds };
  }

  private static safeBounds(tree: SvgTree, roots: readonly SemanticNode[]): Rect | null
  {
    try {
      return BoundsMeasure.forSelection(tree, { paths: roots.map((root) => root.path) })
        .bounds;
    } catch {
      return null;
    }
  }

  private static aggregate<T>(values: readonly T[]): MixedValue<T>
  {
    const first = values[0];

    if (first === undefined || values.some((value) => !Object.is(value, first))) {
      return MIXED_VALUE;
    }

    return first;
  }

  private static isStrictAncestor(ancestor: ChildPath, descendant: ChildPath): boolean
  {
    return (
      ancestor.length < descendant.length
      && ancestor.every((value, index) => value === descendant[index])
    );
  }
}
