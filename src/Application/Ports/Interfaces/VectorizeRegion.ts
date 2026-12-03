import type { VectorizeShapeFit } from "../Types/VectorizeShapeFit";
import type { VectorizeTwin } from "./VectorizeTwin";

export interface VectorizeRegion
{
  readonly id: string;
  readonly color: string;
  readonly background?: boolean;
  readonly area?: boolean;
  readonly shows?: string;
  readonly areaPct: number;
  readonly bbox: readonly [number, number, number, number];
  readonly labelPoint: readonly [number, number];
  readonly holes: number;
  readonly parent?: string;
  readonly neighbors: readonly string[];
  readonly over?: readonly string[];
  readonly z: number;
  readonly small: boolean;
  readonly fit?: VectorizeShapeFit;
  readonly same?: VectorizeTwin;
}
