import type { Frame } from "@/Domain/Project/Interfaces/Frame";

export interface InspectorStripSummaryProps
{
  readonly frame: Frame | null;
  readonly selectedCount: number;
}
