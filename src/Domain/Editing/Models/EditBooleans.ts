import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { EDIT_KEY_ATTRIBUTE } from "../Config/EditingConfig";
import type { LocatedElement } from "../Interfaces/LocatedElement";
import type { BooleanOperationKind } from "../Types/BooleanOperationKind";
import { EditCloner } from "./EditCloner";
import type { EditIdAllocator } from "./EditIdAllocator";
import { EditMatrices } from "./EditMatrices";
import { EditPaint } from "./EditPaint";
import { EditStructure } from "./EditStructure";
import { EditTree } from "./EditTree";
import { EditTreeMutation } from "./EditTreeMutation";
import { PathBooleans } from "./PathBooleans";
import { PathModel } from "./PathModel";
import { ShapePathConverter } from "./ShapePathConverter";

export class EditBooleans
{
  static apply(
    root: SvgElement,
    keys: readonly string[],
    input: { readonly kind: BooleanOperationKind; readonly base: Matrix2D; readonly ids: EditIdAllocator; readonly nextKey: () => string },
  ): { readonly root: SvgElement; readonly keys: readonly string[] }
  {
    const operands = EditStructure.located(root, EditTree.topmost(root, keys)).filter((entry) => ShapePathConverter.isShape(entry.node));
    const bottom = operands[0];

    if (bottom === undefined || operands.length < 2) {
      return { root, keys };
    }

    const toBottom = AffineMatrix.invert(EditMatrices.elementToFrame(root, bottom.path, input.base));
    const data = operands.map((operand) => EditBooleans.operand(root, operand, toBottom, input.base));
    const results = PathBooleans.run(data, input.kind).map((d) => PathModel.serialize(PathModel.closeLoops(PathModel.parse(d)))).filter((d) => d.length > 0);
    const others = operands.slice(1).map((operand) => EditTree.keyOf(operand.node) ?? "");
    let current = EditStructure.remove(root, others);
    const bottomKey = EditTree.keyOf(bottom.node) ?? "";
    const located = EditTree.locate(current, bottomKey);

    if (located === undefined) {
      return { root: current, keys: [] };
    }

    const [first, ...pieces] = results;

    if (first === undefined) {
      return { root: EditTreeMutation.remove(current, located.path), keys: [] };
    }

    const replaced = EditBooleans.withData(ShapePathConverter.toPathElement(located.node), first);
    current = EditTreeMutation.replace(current, located.path, replaced);
    const resultKeys = [bottomKey];

    for (const [offset, d] of pieces.entries()) {
      const piece = EditBooleans.withData(EditCloner.clone(replaced, input), d);
      current = EditTreeMutation.insert(current, located.path.slice(0, -1), EditTreeMutation.last(located.path) + 1 + offset, piece);
      resultKeys.push(EditTree.keyOf(piece) ?? "");
    }

    return { root: current, keys: resultKeys };
  }

  private static operand(root: SvgElement, operand: LocatedElement, toBottom: Matrix2D, base: Matrix2D): { readonly d: string; readonly evenOdd: boolean }
  {
    const matrix = AffineMatrix.multiply(toBottom, EditMatrices.elementToFrame(root, operand.path, base));
    const contours = PathModel.transform(ShapePathConverter.contours(operand.node), matrix).map((contour) => ({ ...contour, closed: true }));

    return { d: PathModel.serialize(contours), evenOdd: EditPaint.read(operand.node, "fill-rule") === "evenodd" };
  }

  private static withData(node: SvgElement, d: string): SvgElement
  {
    const attrs = node.attrs.filter(([name]) => name !== "d" && name !== EDIT_KEY_ATTRIBUTE);
    const key = node.attrs.find(([name]) => name === EDIT_KEY_ATTRIBUTE);

    return { ...node, attrs: key === undefined ? [["d", d], ...attrs] : [["d", d], ...attrs, key] };
  }
}
