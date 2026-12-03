import type { ProjectReferenceSnapshot } from "@/Domain/Project/Interfaces/ProjectReferenceSnapshot";

import { PROJECT_REFERENCE_LIMITS } from "../Config/ProjectReferenceLimits";
import type { ProjectReferenceDraft } from "../Interfaces/ProjectReferenceDraft";
import type { ProjectReferenceImage } from "../Interfaces/ProjectReferenceImage";
import type { ProjectReferenceIssue } from "../Interfaces/ProjectReferenceIssue";
import { ProjectReferenceImageSignature } from "./ProjectReferenceImageSignature";

export class ProjectReferenceValidator
{
  static validate(draft: ProjectReferenceDraft, library: readonly ProjectReferenceSnapshot[], editingId: string | null): readonly ProjectReferenceIssue[]
  {
    const others = library.filter((item) => item.id !== editingId);

    const issues: ProjectReferenceIssue[] = [
      ...ProjectReferenceValidator.nameIssues(draft.name, others),
      ...ProjectReferenceValidator.descriptionIssues(draft.description),
    ];

    if (draft.image === null) {
      if (editingId === null) {
        issues.push({ code: "image_required", field: "image" });
      }

      return issues;
    }

    issues.push(...ProjectReferenceValidator.imageIssues(draft.image));

    if (editingId === null && others.length >= PROJECT_REFERENCE_LIMITS.maxCount) {
      issues.push({ code: "library_full", field: "image" });
    }

    const otherBytes = others.reduce((sum, item) => sum + item.data.byteLength, 0);

    if (otherBytes + draft.image.bytes.byteLength > PROJECT_REFERENCE_LIMITS.maxTotalBytes) {
      issues.push({ code: "library_too_large", field: "image" });
    }

    return issues;
  }

  static normalizeName(name: string): string
  {
    return name.trim().replace(/\s+/gu, " ");
  }

  private static nameIssues(name: string, others: readonly ProjectReferenceSnapshot[]): readonly ProjectReferenceIssue[]
  {
    const normalized = ProjectReferenceValidator.normalizeName(name);

    if (normalized.length === 0) {
      return [{ code: "name_required", field: "name" }];
    }

    if (normalized.length > PROJECT_REFERENCE_LIMITS.maxNameLength) {
      return [{ code: "name_too_long", field: "name" }];
    }

    const key = normalized.toLowerCase();

    if (others.some((item) => item.name.toLowerCase() === key)) {
      return [{ code: "name_duplicate", field: "name" }];
    }

    return [];
  }

  private static descriptionIssues(description: string): readonly ProjectReferenceIssue[]
  {
    if (description.trim().length > PROJECT_REFERENCE_LIMITS.maxDescriptionLength) {
      return [{ code: "description_too_long", field: "description" }];
    }

    return [];
  }

  private static imageIssues(image: ProjectReferenceImage): readonly ProjectReferenceIssue[]
  {
    if (ProjectReferenceImageSignature.detect(image.bytes) !== image.mediaType) {
      return [{ code: "image_format", field: "image" }];
    }

    if (image.bytes.byteLength > PROJECT_REFERENCE_LIMITS.maxImageBytes) {
      return [{ code: "image_too_large", field: "image" }];
    }

    const maxSide = PROJECT_REFERENCE_LIMITS.maxImageDimension;
    const validSize = image.width > 0 && image.height > 0 && image.width <= maxSide && image.height <= maxSide;

    if (!validSize) {
      return [{ code: "image_dimensions", field: "image" }];
    }

    return [];
  }
}
