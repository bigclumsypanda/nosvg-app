import type { ExportStage } from "../Types/ExportStage";

export interface ExportProgress
{
  readonly stage: ExportStage;
  readonly fraction?: number;
}
