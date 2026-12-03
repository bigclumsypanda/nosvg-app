import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import { SvgPathPointParser } from "@/Domain/Geometry/Models/SvgPathPointParser";
import { SvgShapeGeometry } from "@/Domain/Geometry/Models/SvgShapeGeometry";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

export class SvgPrimitivePath
{
  static of(node: SvgElement): Path2D | null
  {
    switch (node.name) {
      case "path":
        return SvgPrimitivePath.fromPathData(node);

      case "rect":
        return SvgPrimitivePath.rectangle(node);

      case "circle":
        return SvgPrimitivePath.circle(node);

      case "ellipse":
        return SvgPrimitivePath.ellipse(node);

      case "line":
        return SvgPrimitivePath.line(node);

      case "polyline":
      case "polygon":
        return SvgPrimitivePath.polygon(node, node.name === "polygon");

      case "text":
      case "image":
        return SvgPrimitivePath.boundsRectangle(node);

      default:
        return null;
    }
  }

  private static fromPathData(node: SvgElement): Path2D | null
  {
    const data = SvgNavigation.getAttribute(node, "d");

    if (data === undefined || data.trim().length === 0) {
      return null;
    }

    try {
      return new Path2D(data);
    } catch {
      return null;
    }
  }

  private static rectangle(node: SvgElement): Path2D | null
  {
    const width = SvgPrimitivePath.read(node, "width");
    const height = SvgPrimitivePath.read(node, "height");

    if (width <= 0 || height <= 0) {
      return null;
    }

    const path = new Path2D();
    const x = SvgPrimitivePath.read(node, "x");
    const y = SvgPrimitivePath.read(node, "y");
    const radius = Math.min(Math.max(SvgPrimitivePath.read(node, "rx"), SvgPrimitivePath.read(node, "ry")), width / 2, height / 2);

    // roundRect is missing on older WebKitGTK; fall back to a square-cornered outline.
    if (radius > 0 && typeof path.roundRect === "function") {
      path.roundRect(x, y, width, height, radius);

      return path;
    }

    path.rect(x, y, width, height);

    return path;
  }

  private static circle(node: SvgElement): Path2D | null
  {
    const radius = SvgPrimitivePath.read(node, "r");

    if (radius <= 0) {
      return null;
    }

    const path = new Path2D();
    path.arc(SvgPrimitivePath.read(node, "cx"), SvgPrimitivePath.read(node, "cy"), radius, 0, Math.PI * 2);

    return path;
  }

  private static ellipse(node: SvgElement): Path2D | null
  {
    const radiusX = SvgPrimitivePath.read(node, "rx");
    const radiusY = SvgPrimitivePath.read(node, "ry");

    if (radiusX <= 0 || radiusY <= 0) {
      return null;
    }

    const path = new Path2D();
    path.ellipse(SvgPrimitivePath.read(node, "cx"), SvgPrimitivePath.read(node, "cy"), radiusX, radiusY, 0, 0, Math.PI * 2);

    return path;
  }

  private static line(node: SvgElement): Path2D
  {
    const path = new Path2D();
    path.moveTo(SvgPrimitivePath.read(node, "x1"), SvgPrimitivePath.read(node, "y1"));
    path.lineTo(SvgPrimitivePath.read(node, "x2"), SvgPrimitivePath.read(node, "y2"));

    return path;
  }

  private static polygon(node: SvgElement, closed: boolean): Path2D | null
  {
    const points = SvgPathPointParser.parsePointList(SvgNavigation.getAttribute(node, "points") ?? "");

    if (points.length < 2) {
      return null;
    }

    const path = new Path2D();
    SvgPrimitivePath.tracePoints(path, points);

    if (closed) {
      path.closePath();
    }

    return path;
  }

  private static tracePoints(path: Path2D, points: readonly Point[]): void
  {
    path.moveTo(points[0]!.x, points[0]!.y);

    for (const point of points.slice(1)) {
      path.lineTo(point.x, point.y);
    }
  }

  private static boundsRectangle(node: SvgElement): Path2D | null
  {
    const bounds = SvgShapeGeometry.primitiveBounds(node, { includeStroke: false });

    if (bounds === null || bounds.width <= 0 || bounds.height <= 0) {
      return null;
    }

    const path = new Path2D();
    path.rect(bounds.x, bounds.y, bounds.width, bounds.height);

    return path;
  }

  private static read(node: SvgElement, attribute: string): number
  {
    return GeometryNumber.read(SvgNavigation.getAttribute(node, attribute), 0);
  }
}
