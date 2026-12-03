import type { ExportProgressListener } from "../Types/ExportProgressListener";
import type { ExportStage } from "../Types/ExportStage";

export class ExportProgressReporter
{
  static report(listener: ExportProgressListener | undefined, stage: ExportStage, fraction?: number): void
  {
    if (listener === undefined) {
      return;
    }

    try {
      listener(fraction === undefined ? { stage } : { stage, fraction: Math.min(1, Math.max(0, fraction)) });
    } catch (error) {
      console.warn("[nosvg] export progress listener failed", error);
    }
  }
}
