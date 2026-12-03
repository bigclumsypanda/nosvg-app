import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { LayerSubmitOptions } from "@/Domain/Layers/Interfaces/LayerSubmitOptions";
import type { CommitResult } from "@/Domain/Transactions/Engine/Interfaces/CommitResult";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export class LayerOperations
{
  static defineParameters(engine: TransactionEngine, layerId: string, parameters: readonly ParameterDef[], options?: LayerSubmitOptions): CommitResult
  {
    return LayerOperations.submit(engine, [{ type: "set_parameter_definitions", layerId, parameters }], options);
  }

  static setParameter(engine: TransactionEngine, layerId: string, parameterId: string, value: unknown, options?: LayerSubmitOptions): CommitResult
  {
    return LayerOperations.submit(engine, [{ type: "set_parameter", layerId, parameterId, value }], options);
  }

  static replaceArtwork(engine: TransactionEngine, layerId: string, subtreeXml: string): CommitResult
  {
    return LayerOperations.submit(engine, [{ type: "replace_subtree", targetId: layerId, subtreeXml }]);
  }

  private static submit(engine: TransactionEngine, operations: DocumentOperation[], options?: LayerSubmitOptions): CommitResult
  {
    return engine.submit({
      source: options?.source ?? "human",
      baseRevision: engine.revision,
      operations,
      ...(options?.idempotencyId === undefined ? {} : { idempotencyId: options.idempotencyId }),
    });
  }
}
