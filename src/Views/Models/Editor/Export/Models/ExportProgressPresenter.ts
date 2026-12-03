import type { ExportProgress } from "@/Application/Documents/Interfaces/ExportProgress";

import { EXPORT_PROGRESS_RANGES } from "../Config/ExportProgressConfig";

export class ExportProgressPresenter
{
  static percent(progress: ExportProgress | null, finished: boolean): number
  {
    if (finished) {
      return 100;
    }

    if (progress === null) {
      return 0;
    }

    const [start, end] = EXPORT_PROGRESS_RANGES[progress.stage];

    return Math.round(start + (end - start) * (progress.fraction ?? 0.5));
  }
}
