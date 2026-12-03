import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { PaintProperty } from "../Types/PaintProperty";
import { EditPaint } from "./EditPaint";
import { EditTree } from "./EditTree";
import { EditTreeMutation } from "./EditTreeMutation";

export class EditPaintOperations
{
  static set(root: SvgElement, keys: readonly string[], input: { readonly property: PaintProperty; readonly value: string | null }): SvgElement
  {
    let current = root;

    for (const key of EditTree.topmost(root, keys)) {
      const located = EditTree.locate(current, key);

      if (located === undefined) {
        continue;
      }

      const targets = input.property === "opacity" || !EditTree.isGroup(located.node) ? [located] : EditPaintOperations.shapesIn(located.node, located.path);

      for (const target of targets) {
        const fresh = EditTree.locate(current, EditTree.keyOf(target.node) ?? "");

        if (fresh !== undefined) {
          current = EditTreeMutation.replace(current, fresh.path, EditPaint.write(fresh.node, input.property, input.value));
        }
      }
    }

    return current;
  }

  static read(root: SvgElement, keys: readonly string[], property: PaintProperty): string | undefined
  {
    const first = keys[0] === undefined ? undefined : EditTree.locate(root, keys[0]);

    if (first === undefined) {
      return undefined;
    }

    const node = property !== "opacity" && EditTree.isGroup(first.node) ? EditPaintOperations.shapesIn(first.node, first.path)[0]?.node : first.node;

    return node === undefined ? undefined : EditPaint.read(node, property);
  }

  private static shapesIn(group: SvgElement, path: readonly number[]): readonly { readonly node: SvgElement; readonly path: readonly number[] }[]
  {
    return EditTree.descendants(group)
      .filter((entry) => !EditTree.isGroup(entry.node))
      .map((entry) => ({ node: entry.node, path: [...path, ...entry.path] }));
  }
}
