import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import { SvgPathPointParser } from "@/Domain/Geometry/Models/SvgPathPointParser";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { EDIT_SHAPE_ELEMENTS, SHAPE_GEOMETRY_ATTRIBUTES } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import { PathModel } from "./PathModel";

export class ShapePathConverter
{
  static isShape(node: SvgElement): boolean
  {
    return EDIT_SHAPE_ELEMENTS.has(node.name);
  }

  static contours(node: SvgElement): readonly PathContour[]
  {
    const data = ShapePathConverter.pathData(node);

    return data === null ? [] : PathModel.parse(data);
  }

  static toPathElement(node: SvgElement, contours: readonly PathContour[] = ShapePathConverter.contours(node)): SvgElement
  {
    const attrs = node.attrs.filter(([name]) => name !== "d" && !(node.name !== "path" && SHAPE_GEOMETRY_ATTRIBUTES.has(name)));

    return { kind: "element", name: "path", attrs: [["d", PathModel.serialize(contours)], ...attrs], children: node.name === "path" ? node.children : [] };
  }

  static pathData(node: SvgElement): string | null
  {
    const read = (name: string): number => GeometryNumber.read(SvgNavigation.getAttribute(node, name), 0);

    switch (node.name) {
      case "path":
        return SvgNavigation.getAttribute(node, "d") ?? null;

      case "rect":
        return ShapePathConverter.rect({
          x: read("x"),
          y: read("y"),
          width: read("width"),
          height: read("height"),
          rx: SvgNavigation.getAttribute(node, "rx"),
          ry: SvgNavigation.getAttribute(node, "ry"),
        });

      case "circle":
        return ShapePathConverter.ellipse({ x: read("cx"), y: read("cy") }, read("r"), read("r"));

      case "ellipse":
        return ShapePathConverter.ellipse({ x: read("cx"), y: read("cy") }, read("rx"), read("ry"));

      case "line":
        return `M${read("x1")} ${read("y1")} L${read("x2")} ${read("y2")}`;

      case "polyline":
      case "polygon":
        return ShapePathConverter.poly(SvgPathPointParser.parsePointList(SvgNavigation.getAttribute(node, "points") ?? ""), node.name === "polygon");

      default:
        return null;
    }
  }

  private static rect(
    input: { readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly rx: string | undefined; readonly ry: string | undefined },
  ): string | null
  {
    const { x, y, width, height } = input;

    if (width <= 0 || height <= 0) {
      return null;
    }

    const rawRx = GeometryNumber.read(input.rx ?? input.ry, 0);
    const rawRy = GeometryNumber.read(input.ry ?? input.rx, 0);
    const rx = Math.min(Math.max(rawRx, 0), width / 2);
    const ry = Math.min(Math.max(rawRy, 0), height / 2);

    if (rx === 0 || ry === 0) {
      return `M${x} ${y} H${x + width} V${y + height} H${x} Z`;
    }

    const arc = (toX: number, toY: number): string => `A${rx} ${ry} 0 0 1 ${toX} ${toY}`;

    return [
      `M${x + rx} ${y}`,
      `H${x + width - rx}`,
      arc(x + width, y + ry),
      `V${y + height - ry}`,
      arc(x + width - rx, y + height),
      `H${x + rx}`,
      arc(x, y + height - ry),
      `V${y + ry}`,
      arc(x + rx, y),
      "Z",
    ].join(" ");
  }

  private static ellipse(center: Point, rx: number, ry: number): string | null
  {
    if (rx <= 0 || ry <= 0) {
      return null;
    }

    const left = `${center.x - rx} ${center.y}`;
    const right = `${center.x + rx} ${center.y}`;

    return `M${left} A${rx} ${ry} 0 1 0 ${right} A${rx} ${ry} 0 1 0 ${left} Z`;
  }

  private static poly(points: readonly Point[], closed: boolean): string | null
  {
    const [first, ...rest] = points;

    if (first === undefined) {
      return null;
    }

    const segments = [`M${first.x} ${first.y}`, ...rest.map((point) => `L${point.x} ${point.y}`)];

    return closed ? `${segments.join(" ")} Z` : segments.join(" ");
  }
}
