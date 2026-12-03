import type { TraceDialogSettings } from "@/Application/Agents/Vectorization/Interfaces/TraceDialogSettings";
import type { TracePreview } from "@/Application/Agents/Vectorization/Interfaces/TracePreview";

export interface VectorizePreviewResult
{
  readonly preview: TracePreview;
  readonly url: string;
  readonly settings: TraceDialogSettings;
}
