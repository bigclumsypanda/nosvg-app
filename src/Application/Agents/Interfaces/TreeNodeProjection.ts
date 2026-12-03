export interface TreeNodeProjection
{
  id: string;
  name: string;
  parentId: string | null;
  order: number;
  depth: number;
  visible: boolean;
  locked: boolean;
  bounds: { x: number; y: number; width: number; height: number } | null;
  parameterNames: readonly string[];
  description?: string;
  tags: readonly string[];
  sortingLayer?: string;
  sortingOrder?: number;
}
