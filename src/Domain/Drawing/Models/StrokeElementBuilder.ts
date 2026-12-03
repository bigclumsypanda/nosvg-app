import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import { PathSimplifier } from "@/Domain/Editing/Models/PathSimplifier";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";

import { TEXT_RUN_ID_SUFFIX } from "@/Domain/Text/Config/TextRunIds";
import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { DRAWING_GEOMETRY_CONFIG } from "../Config/DrawingGeometryConfig";
import type { DrawingStroke } from "../Interfaces/DrawingStroke";
import type { StrokeAttribute } from "../Types/StrokeAttribute";
import { DrawingStrokeFactory } from "./DrawingStrokeFactory";
import { StrokeFilterDefs } from "./StrokeFilterDefs";
import { StrokeGeometry } from "./StrokeGeometry";
import { StrokePathBuilder } from "./StrokePathBuilder";
import { StrokeSimplifier } from "./StrokeSimplifier";

export class StrokeElementBuilder
{
  private static readonly pathDataCache = new WeakMap<DrawingStroke, string>();

  static isMergeable(stroke: DrawingStroke): boolean
  {
    return stroke.shape === "freehand" || stroke.shape === "line";
  }

  static paintKey(stroke: DrawingStroke): string
  {
    const { color, width, opacity, fill, softness, dash } = stroke.paint;

    return [color, width, opacity, fill ?? "none", DrawingStrokeFactory.paintedCap(stroke), softness, dash].join("|");
  }

  static path(run: readonly DrawingStroke[], layerId: string): SvgElement | null
  {
    const first = run[0];

    if (first === undefined) {
      return null;
    }

    const data = run.map((stroke) => StrokeElementBuilder.pathData(stroke)).filter((value) => value.length > 0).join("");

    if (data.length === 0) {
      return null;
    }

    return {
      kind: "element",
      name: "path",
      attrs: [["d", data], ...StrokeElementBuilder.strokePaint(first, layerId), ["fill", "none"]],
      children: [],
    };
  }

  static shape(stroke: DrawingStroke, layerId: string): SvgElement | null
  {
    if (stroke.shape === "text") {
      return StrokeElementBuilder.label(stroke, layerId);
    }

    const box = StrokeGeometry.bounds(stroke);
    const fill: StrokeAttribute = ["fill", stroke.paint.fill ?? "none"];

    if (stroke.shape === "rect") {
      const corner = Math.min(stroke.radius, box.width / 2, box.height / 2);

      const attrs: StrokeAttribute[] = [
        ["x", StrokeElementBuilder.number(box.x)],
        ["y", StrokeElementBuilder.number(box.y)],
        ["width", StrokeElementBuilder.number(box.width)],
        ["height", StrokeElementBuilder.number(box.height)],
      ];

      if (corner > 0) {
        attrs.push(["rx", StrokeElementBuilder.number(corner)]);
      }

      return { kind: "element", name: "rect", attrs: [...attrs, ...StrokeElementBuilder.strokePaint(stroke, layerId), fill], children: [] };
    }

    const attrs: readonly StrokeAttribute[] = [
      ["cx", StrokeElementBuilder.number(box.x + box.width / 2)],
      ["cy", StrokeElementBuilder.number(box.y + box.height / 2)],
      ["rx", StrokeElementBuilder.number(box.width / 2)],
      ["ry", StrokeElementBuilder.number(box.height / 2)],
    ];

    return { kind: "element", name: "ellipse", attrs: [...attrs, ...StrokeElementBuilder.strokePaint(stroke, layerId), fill], children: [] };
  }

  private static label(stroke: DrawingStroke, layerId: string): SvgElement | null
  {
    const anchor = stroke.points[0];
    const content = stroke.text ?? "";

    if (anchor === undefined || content.length === 0) {
      return null;
    }

    const attrs: StrokeAttribute[] = [
      ["id", `${layerId}${TEXT_RUN_ID_SUFFIX}-${stroke.id}`],
      ["x", StrokeElementBuilder.number(anchor.x)],
      ["y", StrokeElementBuilder.number(anchor.y)],
      ["font-size", StrokeElementBuilder.number(stroke.paint.width)],
      ["font-family", stroke.paint.fontFamily ?? TextFontCatalog.familyOf(undefined)],
      ["fill", stroke.paint.color],
    ];

    if (stroke.paint.opacity < 1) {
      attrs.push(["opacity", StrokeElementBuilder.number(stroke.paint.opacity)]);
    }

    const filter = StrokeFilterDefs.referenceFor(layerId, stroke);

    if (filter !== null) {
      attrs.push(["filter", filter]);
    }

    return { kind: "element", name: "text", attrs, children: [{ kind: "text", data: content }] };
  }

  private static pathData(stroke: DrawingStroke): string
  {
    const cached = StrokeElementBuilder.pathDataCache.get(stroke);

    if (cached !== undefined) {
      return cached;
    }

    const data = StrokeElementBuilder.buildPathData(stroke);
    StrokeElementBuilder.pathDataCache.set(stroke, data);

    return data;
  }

  private static buildPathData(stroke: DrawingStroke): string
  {
    if (stroke.shape !== "freehand") {
      return StrokePathBuilder.toPathData(stroke.points);
    }

    const fitted = StrokeElementBuilder.fittedPathData(stroke);

    return fitted ?? StrokePathBuilder.toPathData(StrokeSimplifier.simplify(stroke.points, DRAWING_GEOMETRY_CONFIG.exportTolerance));
  }

  private static fittedPathData(stroke: DrawingStroke): string | null
  {
    if (stroke.fitTolerance === undefined || stroke.points.length < 3) {
      return null;
    }

    const contour = StrokeElementBuilder.contour(stroke);

    return contour === null ? null : PathModel.serialize([contour]);
  }

  static contour(stroke: DrawingStroke): PathContour | null
  {
    if (stroke.fitTolerance !== undefined && stroke.points.length >= 3) {
      return PathSimplifier.fitPoints(stroke.points, stroke.fitTolerance, stroke.closed === true);
    }

    const points = StrokeSimplifier.simplify(stroke.points, DRAWING_GEOMETRY_CONFIG.exportTolerance);

    return points.length < 2 ? null : { closed: false, nodes: points.map((point) => ({ point, in: null, out: null, type: "cusp" as const })) };
  }

  private static strokePaint(stroke: DrawingStroke, layerId: string): readonly StrokeAttribute[]
  {
    const { color, width, opacity, dash } = stroke.paint;
    const cap = DrawingStrokeFactory.paintedCap(stroke);

    const attrs: StrokeAttribute[] = [
      ["stroke", color],
      ["stroke-width", StrokeElementBuilder.number(width)],
      ["stroke-linecap", cap],
      ["stroke-linejoin", cap === "butt" ? "miter" : "round"],
    ];

    if (dash > 0) {
      attrs.push(["stroke-dasharray", `${StrokeElementBuilder.number(dash)} ${StrokeElementBuilder.number(dash)}`]);
    }

    if (opacity < 1) {
      attrs.push(["opacity", StrokeElementBuilder.number(opacity)]);
    }

    const filter = StrokeFilterDefs.referenceFor(layerId, stroke);

    if (filter !== null) {
      attrs.push(["filter", filter]);
    }

    return attrs;
  }

  private static number(value: number): string
  {
    return GeometryNumber.format(value, DRAWING_GEOMETRY_CONFIG.coordinatePrecision);
  }
}
