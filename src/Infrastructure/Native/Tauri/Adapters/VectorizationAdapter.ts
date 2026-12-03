import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { VectorizationEnginePort } from "@/Application/Ports/Interfaces/VectorizationEnginePort";
import type { VectorizeComparison } from "@/Application/Ports/Interfaces/VectorizeComparison";
import type { VectorizeSharedOutline } from "@/Application/Ports/Interfaces/VectorizeSharedOutline";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

export class VectorizationAdapter
{
  static create(): VectorizationEnginePort
  {
    return {
      analyzeVectorization: (request) => VectorizationAdapter.call<VectorizeTrace>("vectorize.analyze", { request }),

      async vectorizationMarks(request)
      {
        return new Uint8Array(await VectorizationAdapter.call<ArrayBuffer>("vectorize.marks", { request }));
      },

      compareVectorization: (request) => VectorizationAdapter.call<VectorizeComparison>("vectorize.compare", { request }),

      shareVectorizationOutline: (request) => VectorizationAdapter.call<VectorizeSharedOutline>("vectorize.share_outline", { request }),

      async cancelVectorization(requestId)
      {
        await VectorizationAdapter.call<null>("vectorize.cancel", { request: { requestId } });
      },
    };
  }

  private static async call<T>(command: string, args?: Record<string, unknown>): Promise<T>
  {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }
}
