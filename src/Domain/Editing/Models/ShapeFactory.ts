import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { SHAPE_FACTORY_CONFIG } from "../Config/EditingConfig";
import type { ShapePaint } from "../Interfaces/ShapePaint";
import type { SpiralShape } from "../Interfaces/SpiralShape";
import type { StarShape } from "../Interfaces/StarShape";
import { PathModel } from "./PathModel";
import { PathSimplifier } from "./PathSimplifier";

export class ShapeFactory
{
  static star(shape: StarShape, paint: ShapePaint): SvgElement | null
  {
    if (shape.radius <= 0 || shape.corners < 3) {
      return null;
    }

    const points = ShapeFactory.starPoints(shape).map((point) => `${PathModel.number(point.x)},${PathModel.number(point.y)}`).join(" ");

    return { kind: "element", name: "polygon", attrs: [["points", points], ...ShapeFactory.paint(paint)], children: [] };
  }

  static spiral(shape: SpiralShape, paint: ShapePaint): SvgElement | null
  {
    if (shape.radius <= 0 || shape.turns <= 0) {
      return null;
    }

    const samples = Math.max(8, Math.round(shape.turns * SHAPE_FACTORY_CONFIG.spiralSamplesPerTurn));
    const points: Point[] = [];

    for (let step = 0; step <= samples; step += 1) {
      const t = step / samples;
      const angle = (shape.rotation * Math.PI) / 180 + t * shape.turns * 2 * Math.PI;
      points.push({ x: shape.center.x + shape.radius * t * Math.cos(angle), y: shape.center.y + shape.radius * t * Math.sin(angle) });
    }

    const contour = PathSimplifier.fitPoints(points, Math.max(shape.radius * SHAPE_FACTORY_CONFIG.spiralTolerance, 0.05), false);

    if (contour === null) {
      return null;
    }

    return { kind: "element", name: "path", attrs: [["d", PathModel.serialize([contour])], ...ShapeFactory.paint({ ...paint, fill: null })], children: [] };
  }

  static starPoints(shape: StarShape): readonly Point[]
  {
    const star = shape.innerRatio < 1;
    const count = star ? shape.corners * 2 : shape.corners;
    const points: Point[] = [];

    for (let index = 0; index < count; index += 1) {
      const radius = star && index % 2 === 1 ? shape.radius * shape.innerRatio : shape.radius;
      const angle = (shape.rotation * Math.PI) / 180 + (index * 2 * Math.PI) / count;
      points.push({ x: shape.center.x + radius * Math.cos(angle), y: shape.center.y + radius * Math.sin(angle) });
    }

    return points;
  }

  static paint(paint: ShapePaint): readonly (readonly [string, string])[]
  {
    const attrs: (readonly [string, string])[] = [["fill", paint.fill ?? "none"]];

    if (paint.stroke !== null) {
      attrs.push(["stroke", paint.stroke], ["stroke-width", PathModel.number(paint.strokeWidth)], ["stroke-linejoin", "round"], ["stroke-linecap", "round"]);
    }

    if (paint.opacity < 1) {
      attrs.push(["opacity", PathModel.number(paint.opacity)]);
    }

    return attrs;
  }
}
