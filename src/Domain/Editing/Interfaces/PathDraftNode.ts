import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface PathDraftNode
{
  point: Point;
  in: Point | null;
  out: Point | null;
}
