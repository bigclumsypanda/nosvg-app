import type { FrameSvgImportOutcome } from "@/Application/Projects/ProjectFiles/Interfaces/FrameSvgImportOutcome";

export class FrameSvgImportNotice
{
  static keyOf(outcome: FrameSvgImportOutcome): string
  {
    if (outcome.rasterOnly) {
      return "editor:workspace.importedRasterSvg";
    }

    return outcome.warnings.length > 0 ? "editor:workspace.importedSvgAdjusted" : "editor:workspace.importedSvg";
  }
}
