import type { VectorizationDialogScope } from "@/Application/Agents/Vectorization/Interfaces/VectorizationDialogScope";
import type { ComposerDraftPart } from "@/Application/Chat/Mentions/Types/ComposerDraftPart";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { LayerEditingMenu } from "../../../Models/Editor/Layers/Interfaces/LayerEditingMenu";

export interface VectorizeEntryInput
{
  readonly vectorizer: () => VectorizationDialogScope | null;
  readonly layerEditing: LayerEditingMenu;
  readonly activeFrameId: FrameId | null;
  readonly showCanvas: () => void;
  readonly selectFrame: (frameId: FrameId) => void;
  readonly draft: (parts: readonly ComposerDraftPart[]) => void;
  readonly onChanged: () => void;
}
