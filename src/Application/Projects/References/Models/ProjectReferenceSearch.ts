import type { ProjectReferenceSnapshot } from "@/Domain/Project/Interfaces/ProjectReferenceSnapshot";
import { SearchTextNormalizer } from "@/Shared/Lib/Models/SearchTextNormalizer";

import { PROJECT_REFERENCE_LIST_PAGING } from "../Config/ProjectReferenceLimits";
import type { ProjectReferencePage } from "../Interfaces/ProjectReferencePage";
import type { ProjectReferenceQuery } from "../Interfaces/ProjectReferenceQuery";
import { ProjectReferenceSummaryMapper } from "./ProjectReferenceSummaryMapper";

export class ProjectReferenceSearch
{
  static page(items: readonly ProjectReferenceSnapshot[], request: ProjectReferenceQuery): ProjectReferencePage
  {
    const ordered = [...items].sort((a, b) => a.position - b.position);
    const matches = ProjectReferenceSearch.match(ordered, request.query ?? "");
    const offset = Math.max(0, Math.floor(request.offset ?? 0));
    const limit = Math.min(PROJECT_REFERENCE_LIST_PAGING.maxLimit, Math.max(1, Math.floor(request.limit ?? PROJECT_REFERENCE_LIST_PAGING.defaultLimit)));
    const slice = matches.slice(offset, offset + limit);
    const end = offset + slice.length;

    return {
      total: matches.length,
      offset,
      items: slice.map((item) => ProjectReferenceSummaryMapper.toSummary(item)),
      nextOffset: end < matches.length ? end : null,
    };
  }

  private static match(items: readonly ProjectReferenceSnapshot[], query: string): readonly ProjectReferenceSnapshot[]
  {
    const words = SearchTextNormalizer.normalize(query).split(" ").filter((word) => word.length > 0);

    if (words.length === 0) {
      return items;
    }

    const scored = items
      .map((item) => ({ item, score: ProjectReferenceSearch.score(item, words) }))
      .filter((entry) => entry.score > 0);

    return scored.sort((a, b) => b.score - a.score || a.item.position - b.item.position).map((entry) => entry.item);
  }

  private static score(item: ProjectReferenceSnapshot, words: readonly string[]): number
  {
    const name = SearchTextNormalizer.normalize(item.name);
    const description = SearchTextNormalizer.normalize(item.description);
    let score = 0;

    for (const word of words) {
      if (name.includes(word)) {
        score += 2;
        continue;
      }

      if (!description.includes(word)) {
        return 0;
      }

      score += 1;
    }

    return score;
  }
}
