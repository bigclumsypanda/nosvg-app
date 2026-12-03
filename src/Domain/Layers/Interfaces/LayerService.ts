import type { BrokenParameterBinding } from "@/Domain/Parameters/Interfaces/BrokenParameterBinding";
import type { CommitResult } from "@/Domain/Transactions/Engine/Interfaces/CommitResult";
import type { CreateLayerInput } from "./CreateLayerInput";
import type { LayerSubmitOptions } from "./LayerSubmitOptions";
import type { SemanticTree } from "./SemanticTree";

export interface LayerService
{
  project(): SemanticTree;
  createLayer(input: CreateLayerInput, options?: LayerSubmitOptions): CommitResult;
  deleteLayers(ids: readonly string[], options?: LayerSubmitOptions): CommitResult;
  duplicateLayers(ids: readonly string[], options?: LayerSubmitOptions): CommitResult;
  renameLayer(id: string, name: string, options?: LayerSubmitOptions): CommitResult;
  reparentLayers(ids: readonly string[], newParentId: string | null, index?: number | null, options?: LayerSubmitOptions): CommitResult;
  groupLayers(ids: readonly string[], input: { groupId?: string; groupName?: string }, options?: LayerSubmitOptions): CommitResult;
  ungroupLayer(id: string, options?: LayerSubmitOptions): CommitResult;
  setVisibility(id: string, visible: boolean, options?: LayerSubmitOptions): CommitResult;
  setLocked(id: string, locked: boolean, options?: LayerSubmitOptions): CommitResult;
  parameterDiagnostics(layerId?: string): readonly BrokenParameterBinding[];
}
