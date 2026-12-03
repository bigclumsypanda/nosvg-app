import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";

import { PATH_SEGMENT_CONFIG } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import type { PathSegmentHit } from "../Interfaces/PathSegmentHit";
import type { PathSegmentRef } from "../Interfaces/PathSegmentRef";
import { CubicBezier } from "./CubicBezier";

export class PathSegmentLocator
{
  static nearest(contours: readonly PathContour[], point: Point, toFrame: Matrix2D): PathSegmentHit | null
  {
    let best: PathSegmentHit | null = null;

    for (const segment of PathSegmentLocator.segments(contours)) {
      const hit = PathSegmentLocator.closestOn(contours, segment, point, toFrame);

      if (hit !== null && (best === null || hit.distance < best.distance)) {
        best = hit;
      }
    }

    return best;
  }

  static pointAt(contours: readonly PathContour[], segment: PathSegmentRef, t: number): Point | null
  {
    const controls = PathSegmentLocator.controls(contours, segment);

    return controls === null ? null : CubicBezier.pointAt(controls[0], controls[1], controls[2], controls[3], t);
  }

  static controls(contours: readonly PathContour[], segment: PathSegmentRef): readonly [Point, Point, Point, Point] | null
  {
    const contour = contours[segment.contour];
    const from = contour?.nodes[segment.from];
    const to = contour?.nodes[segment.to];

    if (from === undefined || to === undefined) {
      return null;
    }

    return [from.point, from.out ?? from.point, to.in ?? to.point, to.point];
  }

  static segments(contours: readonly PathContour[]): readonly PathSegmentRef[]
  {
    return contours.flatMap((contour, contourIndex) => {
      const count = contour.nodes.length;
      const last = contour.closed ? count : count - 1;
      const refs: PathSegmentRef[] = [];

      for (let from = 0; from < last; from += 1) {
        refs.push({ contour: contourIndex, from, to: (from + 1) % count });
      }

      return refs;
    });
  }

  private static closestOn(contours: readonly PathContour[], segment: PathSegmentRef, point: Point, toFrame: Matrix2D): PathSegmentHit | null
  {
    const controls = PathSegmentLocator.controls(contours, segment);

    if (controls === null) {
      return null;
    }

    const distanceAt = (t: number): number => {
      const onCurve = AffineMatrix.transformPoint(toFrame, CubicBezier.pointAt(controls[0], controls[1], controls[2], controls[3], t));

      return Math.hypot(onCurve.x - point.x, onCurve.y - point.y);
    };

    const samples = PATH_SEGMENT_CONFIG.hitSamples;
    let bestT = 0;
    let bestDistance = distanceAt(0);

    for (let step = 1; step <= samples; step += 1) {
      const t = step / samples;
      const distance = distanceAt(t);

      if (distance < bestDistance) {
        bestT = t;
        bestDistance = distance;
      }
    }

    let span = 1 / samples;

    for (let round = 0; round < PATH_SEGMENT_CONFIG.refineRounds; round += 1) {
      span /= 2;

      for (const t of [bestT - span, bestT + span]) {
        const clamped = Math.min(1, Math.max(0, t));
        const distance = distanceAt(clamped);

        if (distance < bestDistance) {
          bestT = clamped;
          bestDistance = distance;
        }
      }
    }

    return { segment, t: bestT, distance: bestDistance };
  }
}
