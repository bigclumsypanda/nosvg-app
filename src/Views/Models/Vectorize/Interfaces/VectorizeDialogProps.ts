import type { TraceDialogSettings } from "@/Application/Agents/Vectorization/Interfaces/TraceDialogSettings";
import type { VectorizationDialogScope } from "@/Application/Agents/Vectorization/Interfaces/VectorizationDialogScope";

import type { VectorizeDialogTarget } from "../Types/VectorizeDialogTarget";

export interface VectorizeDialogProps
{
  readonly target: VectorizeDialogTarget | null;
  readonly vectorizer: () => VectorizationDialogScope | null;
  readonly activeFrameId: string | null;
  readonly onClose: () => void;
  readonly onImported: (frameId: string) => void;
  readonly onAskAgent: (target: VectorizeDialogTarget, settings: TraceDialogSettings) => void;
}
