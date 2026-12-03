import type { PathNode } from "./PathNode";

export interface PathContour
{
  readonly nodes: readonly PathNode[];
  readonly closed: boolean;
}
