import type { ProjectReferenceSnapshot } from "@/Domain/Project/Interfaces/ProjectReferenceSnapshot";

import type { ProjectReferenceSummary } from "../Interfaces/ProjectReferenceSummary";

export class ProjectReferenceSummaryMapper
{
  static toSummary(item: ProjectReferenceSnapshot): ProjectReferenceSummary
  {
    return {
      id: item.id,
      name: item.name,
      description: item.description,
      mediaType: item.mediaType,
      width: item.width,
      height: item.height,
      byteSize: item.data.byteLength,
      position: item.position,
      updatedAt: item.updatedAt,
    };
  }
}
