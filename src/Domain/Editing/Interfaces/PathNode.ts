import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import type { PathNodeType } from "../Types/PathNodeType";

export interface PathNode
{
  readonly point: Point;
  readonly in: Point | null;
  readonly out: Point | null;
  readonly type: PathNodeType;
}
