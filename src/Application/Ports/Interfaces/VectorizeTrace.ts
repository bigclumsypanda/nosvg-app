import type { VectorizeRegion } from "./VectorizeRegion";

export interface VectorizeTrace
{
  readonly handle: string;
  readonly width: number;
  readonly height: number;
  readonly palette: readonly string[];
  readonly regions: readonly VectorizeRegion[];
  readonly ends?: readonly (readonly [number, number])[];
  readonly closes?: readonly (readonly [number, number, number, number])[];
  readonly geometry: Readonly<Record<string, string>>;
  readonly small: { readonly count: number; readonly areaPct: number };
}
