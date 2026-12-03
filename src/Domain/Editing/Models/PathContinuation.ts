import type { PathContour } from "../Interfaces/PathContour";
import type { PathNode } from "../Interfaces/PathNode";
import { PathModel } from "./PathModel";

export class PathContinuation
{
  static append(
    contours: readonly PathContour[],
    anchor: { readonly contour: number; readonly atStart: boolean },
    input: { readonly addition: PathContour; readonly closes: boolean },
  ): readonly PathContour[]
  {
    const existing = contours[anchor.contour];
    const head = input.addition.nodes[0];

    if (existing === undefined || existing.closed || head === undefined || input.addition.nodes.length < 2) {
      return contours;
    }

    const oriented = anchor.atStart ? PathModel.reverse(existing) : existing;
    const tail = oriented.nodes[oriented.nodes.length - 1];

    if (tail === undefined) {
      return contours;
    }

    const joined: PathNode = { ...tail, out: head.out, type: "cusp" };
    const nodes = [...oriented.nodes.slice(0, -1), joined, ...input.addition.nodes.slice(1)];
    const merged = input.closes ? PathContinuation.close(nodes) : { closed: false, nodes };

    return contours.map((contour, index) => (index === anchor.contour ? merged : contour));
  }

  private static close(nodes: readonly PathNode[]): PathContour
  {
    const first = nodes[0];
    const last = nodes[nodes.length - 1];

    if (first === undefined || last === undefined || nodes.length < 3) {
      return { closed: false, nodes };
    }

    return { closed: true, nodes: [{ ...first, in: last.in, type: "cusp" }, ...nodes.slice(1, -1)] };
  }
}
