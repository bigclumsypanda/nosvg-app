import type { VectorizationEnginePort } from "@/Application/Ports/Interfaces/VectorizationEnginePort";
import type { VectorizeAnalyzeRequest } from "@/Application/Ports/Interfaces/VectorizeAnalyzeRequest";
import type { VectorizeCompareRequest } from "@/Application/Ports/Interfaces/VectorizeCompareRequest";
import type { VectorizeComparison } from "@/Application/Ports/Interfaces/VectorizeComparison";
import type { VectorizeMarksRequest } from "@/Application/Ports/Interfaces/VectorizeMarksRequest";
import type { VectorizeSharedOutline } from "@/Application/Ports/Interfaces/VectorizeSharedOutline";
import type { VectorizeShareOutlineRequest } from "@/Application/Ports/Interfaces/VectorizeShareOutlineRequest";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

import { MOCK_VECTORIZE_COMPARISON, MOCK_VECTORIZE_MARKS_BASE64, MOCK_VECTORIZE_TRACE } from "../Config/MockVectorizationConfig";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const vectorizationMockMethods: ThisType<MockNativeBridge> & VectorizationEnginePort = {
  analyzeVectorization(this: MockNativeBridge, request: VectorizeAnalyzeRequest): Promise<VectorizeTrace>
  {
    this.calls.push("analyzeVectorization");

    const source = "sha256" in request.source ? request.source.sha256 : "inline";

    return Promise.resolve({ ...MOCK_VECTORIZE_TRACE, handle: `${source}:flat` });
  },

  vectorizationMarks(this: MockNativeBridge, _request: VectorizeMarksRequest): Promise<Uint8Array>
  {
    this.calls.push("vectorizationMarks");

    return Promise.resolve(Uint8Array.from(atob(MOCK_VECTORIZE_MARKS_BASE64), (character) => character.charCodeAt(0)));
  },

  compareVectorization(this: MockNativeBridge, _request: VectorizeCompareRequest): Promise<VectorizeComparison>
  {
    this.calls.push("compareVectorization");

    return Promise.resolve(MOCK_VECTORIZE_COMPARISON);
  },

  shareVectorizationOutline(this: MockNativeBridge, request: VectorizeShareOutlineRequest): Promise<VectorizeSharedOutline>
  {
    this.calls.push("shareVectorizationOutline");

    return Promise.resolve({ pieces: request.owners.map(() => null), rest: MOCK_VECTORIZE_TRACE.geometry[request.outline] ?? null });
  },

  cancelVectorization(this: MockNativeBridge, _requestId: string): Promise<void>
  {
    this.calls.push("cancelVectorization");

    return Promise.resolve();
  },
};
