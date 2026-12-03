import { TextBlockContent } from "@/Domain/Text/Models/TextBlockContent";
import { TextBlockReader } from "@/Domain/Text/Models/TextBlockReader";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { DEFAULT_STROKE_WIDTH, DEFAULT_TEXT_SIZE, TEXT_ADVANCE_RATIO, TEXT_ANCHOR_SHARE } from "../Config/BoundsDefaults";
import type { BoundsOptions } from "../Interfaces/BoundsOptions";
import type { Matrix2D } from "../Interfaces/Matrix2D";
import type { Point } from "../Interfaces/Point";
import type { Rect } from "../Interfaces/Rect";
import { AffineMatrix } from "./AffineMatrix";
import { GeometryNumber } from "./GeometryNumber";
import { SvgPathPointParser } from "./SvgPathPointParser";

export class SvgShapeGeometry
{
  static presentationValue(node: SvgElement, property: string): string | undefined
  {
    const attribute = SvgNavigation.getAttribute(node, property);

    if (attribute !== undefined) {
      return attribute.trim();
    }

    const style = SvgNavigation.getAttribute(node, "style");

    if (style === undefined) {
      return undefined;
    }

    for (const declaration of style.split(";")) {
      const separator = declaration.indexOf(":");

      if (separator <= 0) {
        continue;
      }

      if (declaration.slice(0, separator).trim() === property) {
        return declaration.slice(separator + 1).trim();
      }
    }

    return undefined;
  }

  static isRendered(node: SvgElement): boolean
  {
    return (
      SvgShapeGeometry.presentationValue(node, "display") !== "none"
      && SvgShapeGeometry.presentationValue(node, "visibility") !== "hidden"
    );
  }

  static primitiveBounds(node: SvgElement, options: BoundsOptions): Rect | null
  {
    if (node.name === "svg" || node.name === "g" || node.name === "defs" || node.name === "symbol") {
      return null;
    }

    const fillBounds = SvgShapeGeometry.shapeBounds(node);
    const hasFill = SvgShapeGeometry.presentationValue(node, "fill") !== "none";
    const hasStroke = SvgShapeGeometry.presentationValue(node, "stroke") !== undefined && SvgShapeGeometry.presentationValue(node, "stroke") !== "none";

    if (!hasFill && !hasStroke) {
      return null;
    }

    if (fillBounds === null) {
      return null;
    }

    if (options.includeStroke === false || !hasStroke) {
      return fillBounds;
    }

    const strokeWidth = GeometryNumber.read(SvgShapeGeometry.presentationValue(node, "stroke-width"), DEFAULT_STROKE_WIDTH);

    return SvgShapeGeometry.expandRect(fillBounds, Math.max(0, strokeWidth) / 2);
  }

  static geometryBounds(node: SvgElement): Rect | null
  {
    return SvgShapeGeometry.shapeBounds(node);
  }

  static rectangle(x: number, y: number, width: number, height: number): Rect | null
  {
    if (![x, y, width, height].every(Number.isFinite) || width < 0 || height < 0) {
      return null;
    }

    return { x, y, width, height };
  }

  static boundsFromPoints(points: readonly Point[]): Rect | null
  {
    if (points.length === 0) {
      return null;
    }

    const minX = Math.min(...points.map((point) => point.x));
    const minY = Math.min(...points.map((point) => point.y));
    const maxX = Math.max(...points.map((point) => point.x));
    const maxY = Math.max(...points.map((point) => point.y));

    return SvgShapeGeometry.rectangle(minX, minY, maxX - minX, maxY - minY);
  }

  static transformRect(rect: Rect, matrix: Matrix2D): Rect
  {
    return SvgShapeGeometry.boundsFromPoints([
      AffineMatrix.transformPoint(matrix, { x: rect.x, y: rect.y }),
      AffineMatrix.transformPoint(matrix, { x: rect.x + rect.width, y: rect.y }),
      AffineMatrix.transformPoint(matrix, { x: rect.x, y: rect.y + rect.height }),
      AffineMatrix.transformPoint(matrix, { x: rect.x + rect.width, y: rect.y + rect.height }),
    ])!;
  }

  private static shapeBounds(node: SvgElement): Rect | null
  {
    switch (node.name) {
      case "rect":
        return SvgShapeGeometry.rectangle(
          GeometryNumber.read(SvgNavigation.getAttribute(node, "x"), 0),
          GeometryNumber.read(SvgNavigation.getAttribute(node, "y"), 0),
          GeometryNumber.read(SvgNavigation.getAttribute(node, "width"), 0),
          GeometryNumber.read(SvgNavigation.getAttribute(node, "height"), 0),
        );

      case "circle": {
        const cx = GeometryNumber.read(SvgNavigation.getAttribute(node, "cx"), 0);
        const cy = GeometryNumber.read(SvgNavigation.getAttribute(node, "cy"), 0);
        const radius = GeometryNumber.read(SvgNavigation.getAttribute(node, "r"), 0);

        return SvgShapeGeometry.rectangle(cx - radius, cy - radius, radius * 2, radius * 2);
      }

      case "ellipse": {
        const cx = GeometryNumber.read(SvgNavigation.getAttribute(node, "cx"), 0);
        const cy = GeometryNumber.read(SvgNavigation.getAttribute(node, "cy"), 0);
        const radiusX = GeometryNumber.read(SvgNavigation.getAttribute(node, "rx"), 0);
        const radiusY = GeometryNumber.read(SvgNavigation.getAttribute(node, "ry"), 0);

        return SvgShapeGeometry.rectangle(cx - radiusX, cy - radiusY, radiusX * 2, radiusY * 2);
      }

      case "line":
        return SvgShapeGeometry.boundsFromPoints([
          { x: GeometryNumber.read(SvgNavigation.getAttribute(node, "x1"), 0), y: GeometryNumber.read(SvgNavigation.getAttribute(node, "y1"), 0) },
          { x: GeometryNumber.read(SvgNavigation.getAttribute(node, "x2"), 0), y: GeometryNumber.read(SvgNavigation.getAttribute(node, "y2"), 0) },
        ]);

      case "polyline":
      case "polygon":
        return SvgShapeGeometry.boundsFromPoints(SvgPathPointParser.parsePointList(SvgNavigation.getAttribute(node, "points") ?? ""));

      case "path":
        return SvgShapeGeometry.boundsFromPoints(SvgPathPointParser.parsePathPoints(SvgNavigation.getAttribute(node, "d") ?? ""));

      case "image":
        return SvgShapeGeometry.rectangle(
          GeometryNumber.read(SvgNavigation.getAttribute(node, "x"), 0),
          GeometryNumber.read(SvgNavigation.getAttribute(node, "y"), 0),
          GeometryNumber.read(SvgNavigation.getAttribute(node, "width"), 0),
          GeometryNumber.read(SvgNavigation.getAttribute(node, "height"), 0),
        );

      case "text":
        return SvgShapeGeometry.textBounds(node);

      default:
        return null;
    }
  }

  private static textBounds(node: SvgElement): Rect | null
  {
    const fontSize = GeometryNumber.read(SvgShapeGeometry.presentationValue(node, "font-size"), DEFAULT_TEXT_SIZE);
    const block = TextBlockReader.read([node], fontSize);
    const anchorShare = TEXT_ANCHOR_SHARE[block.align] ?? 0;

    const corners = block.lines.flatMap((line): readonly Point[] => {
      const width = TextBlockContent.clean(line.text).length * fontSize * TEXT_ADVANCE_RATIO;
      const left = block.anchorX - width * anchorShare;

      return width === 0 ? [] : [{ x: left, y: line.baseline - fontSize }, { x: left + width, y: line.baseline }];
    });

    return SvgShapeGeometry.boundsFromPoints(corners);
  }

  private static expandRect(rect: Rect, amount: number): Rect
  {
    return {
      x: rect.x - amount,
      y: rect.y - amount,
      width: rect.width + amount * 2,
      height: rect.height + amount * 2,
    };
  }
}
