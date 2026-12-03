import type { LayeredExportFormat } from "../Types/LayeredExportFormat";
import type { LayeredExportPlan } from "./LayeredExportPlan";
import type { LayeredExportSurface } from "./LayeredExportSurface";

export interface LayeredExportEncoder
{
  readonly format: LayeredExportFormat;
  readonly wantsComposite?: boolean;
  encode(input: {
    readonly plan: LayeredExportPlan;
    readonly surfaces: readonly LayeredExportSurface[];
    readonly composite: LayeredExportSurface | null;
    readonly suggestedName: string;
  }): Promise<Uint8Array>;
}
