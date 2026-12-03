import type { TraceDialogSettings } from "@/Application/Agents/Vectorization/Interfaces/TraceDialogSettings";
import type { TracePreview } from "@/Application/Agents/Vectorization/Interfaces/TracePreview";

export interface VectorizePreviewController
{
  readonly settings: TraceDialogSettings;
  readonly change: (next: Partial<TraceDialogSettings>) => void;
  readonly sourceUrl: string | null;
  readonly preview: TracePreview | null;
  readonly previewUrl: string | null;
  readonly ready: boolean;
  readonly tracing: boolean;
  readonly importing: boolean;
  readonly error: string | null;
  readonly importLayers: () => Promise<string | null>;
  readonly prewarm: () => void;
}
