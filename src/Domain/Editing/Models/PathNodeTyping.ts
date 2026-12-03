import { PATH_POINT_EPSILON } from "../Config/EditingConfig";
import type { PathNode } from "../Interfaces/PathNode";
import type { PathNodeType } from "../Types/PathNodeType";

export class PathNodeTyping
{
  static infer(node: Pick<PathNode, "point" | "in" | "out">): PathNodeType
  {
    if (node.in === null || node.out === null) {
      return "cusp";
    }

    const inX = node.in.x - node.point.x;
    const inY = node.in.y - node.point.y;
    const outX = node.out.x - node.point.x;
    const outY = node.out.y - node.point.y;
    const inLength = Math.hypot(inX, inY);
    const outLength = Math.hypot(outX, outY);

    if (inLength < PATH_POINT_EPSILON || outLength < PATH_POINT_EPSILON) {
      return "cusp";
    }

    const cross = (inX * outY - inY * outX) / (inLength * outLength);
    const dot = (inX * outX + inY * outY) / (inLength * outLength);

    if (Math.abs(cross) > 0.02 || dot > -0.98) {
      return "cusp";
    }

    return Math.abs(inLength - outLength) < 0.01 * Math.max(inLength, outLength) + PATH_POINT_EPSILON ? "symmetric" : "smooth";
  }
}
