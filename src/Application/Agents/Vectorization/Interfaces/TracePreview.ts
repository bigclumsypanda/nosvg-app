import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

export interface TracePreview
{
  readonly trace: VectorizeTrace;
  // Rendered to a picture for display, never inserted into the page.
  readonly svg: string;
  readonly regions: number;
  readonly svgBytes: number;
  readonly milliseconds: number;
}
