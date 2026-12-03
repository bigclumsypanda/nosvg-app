import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import { BindingTransformMiniParser } from "@/Domain/Parameters/Models/BindingTransformMiniParser";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { PIVOTED_TRANSFORM_TARGETS } from "../Config/ParameterTargetRules";
import type { ArtworkAttributeEdit } from "../Interfaces/ArtworkAttributeEdit";
import type { LocatedElement } from "../Interfaces/LocatedElement";

export class ParameterPivotLocator
{
  static edit(target: string, element: LocatedElement, requested: unknown): ArtworkAttributeEdit | null
  {
    if (!PIVOTED_TRANSFORM_TARGETS.has(target)) {
      return null;
    }

    const explicit = ParameterPivotLocator.point(requested);

    if (explicit !== null) {
      return { element: element.id, attribute: "transform-origin", value: `${explicit.x} ${explicit.y}` };
    }

    if (ParameterPivotLocator.hasPivot(element)) {
      return null;
    }

    const localNode = {
      ...element.node,
      attrs: element.node.attrs.filter(([name]) => name !== "transform" && name !== "transform-origin"),
    };

    const { bounds } = BoundsMeasure.forPath({ root: localNode, trailing: "" }, [], { includeStroke: false });

    if (bounds === null) {
      return null;
    }

    const x = GeometryNumber.round(bounds.x + bounds.width / 2, 2);
    const y = GeometryNumber.round(bounds.y + bounds.height / 2, 2);

    return { element: element.id, attribute: "transform-origin", value: `${x} ${y}` };
  }

  private static point(value: unknown): Point | null
  {
    const coordinates = ParameterPivotLocator.coordinates(value).map(Number);
    const [x, y] = coordinates;

    if (coordinates.length !== 2 || x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) {
      return null;
    }

    return { x: GeometryNumber.round(x, 2), y: GeometryNumber.round(y, 2) };
  }

  private static coordinates(value: unknown): readonly unknown[]
  {
    if (Array.isArray(value)) {
      return value;
    }

    if (typeof value === "string") {
      return value.trim().split(/[\s,]+/);
    }

    if (typeof value === "object" && value !== null && "x" in value && "y" in value) {
      return [value.x, value.y];
    }

    return [];
  }

  private static hasPivot(element: LocatedElement): boolean
  {
    if (SvgNavigation.getAttribute(element.node, "transform-origin") !== undefined) {
      return true;
    }

    const transform = SvgNavigation.getAttribute(element.node, "transform") ?? "";

    try {
      return BindingTransformMiniParser.parse(transform).some((component) => component.name === "rotate" && component.values.length === 3);
    } catch {
      return false;
    }
  }
}
