import { IDENTITY_MATRIX } from "@/Domain/Geometry/Config/MatrixDefaults";
import type { BoundsMeasurement } from "@/Domain/Geometry/Interfaces/BoundsMeasurement";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { INHERITED_PRESENTATION_PROPERTIES } from "../Config/SubtreeExtractionConfig";
import type { ResolvedLayer } from "../Interfaces/ResolvedLayer";

export class SubtreePresentationContext
{
  static measureSelection(tree: SvgTree, layers: readonly ResolvedLayer[]): BoundsMeasurement
  {
    return BoundsMeasure.forSelection(tree, { paths: layers.map((layer) => layer.path) });
  }

  static applyRootContext(node: SvgElement, tree: SvgTree, path: ChildPath, inherited: ReadonlyMap<string, string>): SvgElement
  {
    let attrs = [...node.attrs];

    for (const property of INHERITED_PRESENTATION_PROPERTIES) {
      if (SubtreePresentationContext.presentationValue(node, property) !== undefined) {
        continue;
      }

      const value = inherited.get(property);

      if (value !== undefined) {
        attrs.push([property, value]);
      }
    }

    const matrix = BoundsMeasure.localToRootMatrix(tree, path);
    attrs = SubtreePresentationContext.setAttribute(attrs, "transform", SubtreePresentationContext.isIdentityMatrix(matrix) ? null : AffineMatrix.serialize(matrix));

    return { ...node, attrs };
  }

  static inheritedPresentationAttributes(tree: SvgTree, path: ChildPath): ReadonlyMap<string, string>
  {
    const values = new Map<string, string>();
    let current: SvgElement = tree.root;
    SubtreePresentationContext.applyPresentationValues(current, values);

    for (const index of path.slice(0, -1)) {
      const child = current.children[index];

      if (child?.kind !== "element") {
        break;
      }

      current = child;
      SubtreePresentationContext.applyPresentationValues(current, values);
    }

    return values;
  }

  static presentationValue(node: SvgElement, property: string): string | undefined
  {
    const style = SubtreePresentationContext.styleDeclarations(node);

    return style.get(property) ?? SvgNavigation.getAttribute(node, property);
  }

  private static applyPresentationValues(node: SvgElement, values: Map<string, string>): void
  {
    for (const property of INHERITED_PRESENTATION_PROPERTIES) {
      const value = SubtreePresentationContext.presentationValue(node, property);

      if (value !== undefined) {
        values.set(property, value);
      }
    }
  }

  private static styleDeclarations(node: SvgElement): ReadonlyMap<string, string>
  {
    const style = SvgNavigation.getAttribute(node, "style");
    const declarations = new Map<string, string>();

    if (style === undefined) {
      return declarations;
    }

    for (const declaration of style.split(";")) {
      const separator = declaration.indexOf(":");

      if (separator <= 0) {
        continue;
      }

      const property = declaration.slice(0, separator).trim();
      const value = declaration.slice(separator + 1).trim();

      if (property.length > 0 && value.length > 0) {
        declarations.set(property, value);
      }
    }

    return declarations;
  }

  private static setAttribute(attrs: readonly (readonly [string, string])[], name: string, value: string | null): Array<readonly [string, string]>
  {
    const withoutName = attrs.filter(([attribute]) => attribute !== name);

    return value === null ? [...withoutName] : [...withoutName, [name, value]];
  }

  private static isIdentityMatrix(matrix: Matrix2D): boolean
  {
    return (
      matrix.a === IDENTITY_MATRIX.a
      && matrix.b === IDENTITY_MATRIX.b
      && matrix.c === IDENTITY_MATRIX.c
      && matrix.d === IDENTITY_MATRIX.d
      && matrix.e === IDENTITY_MATRIX.e
      && matrix.f === IDENTITY_MATRIX.f
    );
  }
}
