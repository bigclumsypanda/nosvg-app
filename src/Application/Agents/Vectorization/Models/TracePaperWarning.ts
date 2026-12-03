import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TracePaperArea } from "../Interfaces/TracePaperArea";

export class TracePaperWarning
{
  static of(paper: readonly TracePaperArea[]): { readonly code: string; readonly message: string }[]
  {
    if (paper.length === 0) {
      return [];
    }

    const listed = paper
      .slice(0, VECTORIZATION_LIMITS.paperAreasListed)
      .map((area) => `${area.region} (shows ${area.shows}) in ${area.group ?? "no group"}`)
      .join(", ");

    const more = paper.length > VECTORIZATION_LIMITS.paperAreasListed ? ` and ${paper.length - VECTORIZATION_LIMITS.paperAreasListed} more` : "";

    return [{
      code: "paper-areas",
      message: `${paper.length} areas are still white paper where the picture shows a color: ${listed}${more}. These are holes in the result: color each `
        + "(a group's fill colors only its main color; put an area of another color in a group with a fill of its own) and check the render before you finish — never hand over white paper the picture does not show",
    }];
  }
}
