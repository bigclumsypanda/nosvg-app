import type { VectorizeAnalyzeRequest } from "./VectorizeAnalyzeRequest";
import type { VectorizeCompareRequest } from "./VectorizeCompareRequest";
import type { VectorizeComparison } from "./VectorizeComparison";
import type { VectorizeMarksRequest } from "./VectorizeMarksRequest";
import type { VectorizeSharedOutline } from "./VectorizeSharedOutline";
import type { VectorizeShareOutlineRequest } from "./VectorizeShareOutlineRequest";
import type { VectorizeTrace } from "./VectorizeTrace";

export interface VectorizationEnginePort
{
  analyzeVectorization(request: VectorizeAnalyzeRequest): Promise<VectorizeTrace>;
  vectorizationMarks(request: VectorizeMarksRequest): Promise<Uint8Array>;
  compareVectorization(request: VectorizeCompareRequest): Promise<VectorizeComparison>;
  shareVectorizationOutline(request: VectorizeShareOutlineRequest): Promise<VectorizeSharedOutline>;
  cancelVectorization(requestId: string): Promise<void>;
}
