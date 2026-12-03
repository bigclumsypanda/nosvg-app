import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { PATH_CONTAINMENT_CURVE_STEPS } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import { PathFlattener } from "./PathFlattener";
import { PathModel } from "./PathModel";

export class PathComponents
{
  static of(d: string): readonly (readonly PathContour[])[]
  {
    const contours = PathModel.parse(d);

    if (contours.length <= 1) {
      return contours.length === 0 ? [] : [contours];
    }

    const polygons = contours.map((contour) => PathFlattener.flatten(contour, PATH_CONTAINMENT_CURVE_STEPS));
    const areas = polygons.map((polygon) => Math.abs(PathComponents.area(polygon)));
    const parents = contours.map((contour, index) => (contour.closed ? PathComponents.container(index, polygons, areas, contours) : null));

    const depth = (index: number): number => {
      let levels = 0;

      for (let parent = parents[index] ?? null; parent !== null; parent = parents[parent] ?? null) {
        levels += 1;
      }

      return levels;
    };

    const components = new Map<number, PathContour[]>();

    for (const [index, contour] of contours.entries()) {
      const parent = parents[index] ?? null;
      const owner = depth(index) % 2 === 1 && parent !== null ? parent : index;

      components.set(owner, [...(components.get(owner) ?? []), contour]);
    }

    return [...components.entries()].sort(([left], [right]) => left - right).map(([owner, list]) => [contours[owner]!, ...list.filter((contour) => contour !== contours[owner])]);
  }

  private static container(index: number, polygons: readonly (readonly Point[])[], areas: readonly number[], contours: readonly PathContour[]): number | null
  {
    const probe = polygons[index]?.[0];
    let best: number | null = null;

    if (probe === undefined) {
      return null;
    }

    for (const [other, polygon] of polygons.entries()) {
      const larger = areas[other]! > areas[index]!;
      const smaller = best === null || areas[other]! < areas[best]!;

      if (other !== index && contours[other]!.closed && larger && smaller && PathComponents.inside(probe, polygon)) {
        best = other;
      }
    }

    return best;
  }

  private static inside(point: Point, polygon: readonly Point[]): boolean
  {
    let inside = false;

    for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
      const a = polygon[index]!;
      const b = polygon[previous]!;

      if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
        inside = !inside;
      }
    }

    return inside;
  }

  private static area(polygon: readonly Point[]): number
  {
    let sum = 0;

    for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
      sum += polygon[previous]!.x * polygon[index]!.y - polygon[index]!.x * polygon[previous]!.y;
    }

    return sum / 2;
  }
}
