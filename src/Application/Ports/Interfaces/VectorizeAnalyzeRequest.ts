import type { VectorizeSource } from "../Types/VectorizeSource";
import type { VectorizeOptions } from "./VectorizeOptions";

export interface VectorizeAnalyzeRequest
{
  readonly source: VectorizeSource;
  readonly options?: VectorizeOptions;
  readonly requestId?: string;
}
