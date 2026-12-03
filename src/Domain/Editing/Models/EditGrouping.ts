import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { EDIT_COORDINATE_PRECISION, EDIT_INHERITED_PAINT, EDIT_KEY_ATTRIBUTE, EDIT_UNGROUP_BLOCKERS } from "../Config/EditingConfig";
import type { EditIdAllocator } from "./EditIdAllocator";
import { EditMatrices } from "./EditMatrices";
import { EditPaint } from "./EditPaint";
import { EditStructure } from "./EditStructure";
import { EditTree } from "./EditTree";
import { EditTreeMutation } from "./EditTreeMutation";

export class EditGrouping
{
  static group(
    root: SvgElement,
    keys: readonly string[],
    input: { readonly ids: EditIdAllocator; readonly nextKey: () => string; readonly base: Matrix2D },
  ): { readonly root: SvgElement; readonly key: string | null }
  {
    const located = EditStructure.located(root, EditTree.topmost(root, keys));
    const top = located[located.length - 1];

    if (top === undefined) {
      return { root, key: null };
    }

    const key = input.nextKey();
    const group: SvgElement = { kind: "element", name: "g", attrs: [["id", input.ids.allocate("group")], [EDIT_KEY_ATTRIBUTE, key]], children: [] };
    const parentPath = top.path.slice(0, -1);
    let current = EditTreeMutation.insert(root, parentPath, EditTreeMutation.last(top.path) + 1, group);

    for (const entry of located) {
      const groupNow = EditTree.locate(current, key);
      const count = groupNow?.node.children.length ?? 0;
      current = EditStructure.moveInto(current, EditTree.keyOf(entry.node) ?? "", { parentKey: key, index: count, base: input.base });
    }

    return { root: current, key };
  }

  static ungroup(root: SvgElement, key: string): { readonly root: SvgElement; readonly keys: readonly string[] } | null
  {
    const located = EditTree.locate(root, key);

    if (located === undefined || located.path.length === 0 || !EditTree.isGroup(located.node) || !EditGrouping.canUngroup(located.node)) {
      return null;
    }

    const group = located.node;
    const children = group.children.map((child) => (child.kind === "element" && EditTree.isObject(child) ? EditGrouping.pushDown(child, group) : child));
    const keys = children.filter((child): child is SvgElement => child.kind === "element").map((child) => EditTree.keyOf(child)).filter((value): value is string => value !== undefined);
    let current = EditTreeMutation.remove(root, located.path);
    const parentPath = located.path.slice(0, -1);
    const index = EditTreeMutation.last(located.path);

    for (const [offset, child] of children.entries()) {
      current = EditTreeMutation.insert(current, parentPath, index + offset, child);
    }

    return { root: current, keys };
  }

  static canUngroup(group: SvgElement): boolean
  {
    return EDIT_UNGROUP_BLOCKERS.every((property) => EditPaint.read(group, property) === undefined);
  }

  private static pushDown(child: SvgElement, group: SvgElement): SvgElement
  {
    let result = EditStructure.withTransform(child, AffineMatrix.multiply(EditMatrices.own(group), EditMatrices.own(child)));

    for (const property of EDIT_INHERITED_PAINT) {
      const inherited = EditPaint.read(group, property);

      if (inherited !== undefined && EditPaint.read(result, property) === undefined) {
        result = EditPaint.write(result, property, inherited);
      }
    }

    return EditGrouping.pushOpacity(result, group);
  }

  private static pushOpacity(child: SvgElement, group: SvgElement): SvgElement
  {
    const hidden = SvgNavigation.getAttribute(group, "display") === "none";
    const shown = hidden ? EditPaint.write(child, "display", "none") : child;
    const groupOpacity = Number(EditPaint.read(group, "opacity") ?? "1");

    if (!Number.isFinite(groupOpacity) || groupOpacity >= 1) {
      return shown;
    }

    const own = Number(EditPaint.read(shown, "opacity") ?? "1");
    const combined = (Number.isFinite(own) ? own : 1) * groupOpacity;

    return EditPaint.write(shown, "opacity", GeometryNumber.format(combined, EDIT_COORDINATE_PRECISION + 1));
  }
}
