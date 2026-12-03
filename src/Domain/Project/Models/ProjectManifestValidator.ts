import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import { PROJECT_LIMITS } from "../Config/ProjectLimits";
import type { ProjectManifest } from "../Interfaces/ProjectManifest";
import { FrameBackgroundValidator } from "./FrameBackgroundValidator";
import { FrameRectValidator } from "./FrameRectValidator";
import { ProjectEntryIdValidator } from "./ProjectEntryIdValidator";

export class ProjectManifestValidator
{
  static validate(manifest: ProjectManifest): readonly string[]
  {
    const issues: string[] = [];

    if (manifest.format.id !== "nosvg/project") {
      issues.push(`format.id must be 'nosvg/project'`);
    }

    if (!Number.isInteger(manifest.format.version) || manifest.format.version < 2) {
      issues.push("format.version must be an integer >= 2");
    }

    if (manifest.project.id.trim().length === 0) {
      issues.push("project.id must be non-empty");
    }

    if (manifest.project.name.trim().length === 0 || manifest.project.name.length > PROJECT_LIMITS.maxNameLength) {
      issues.push("project.name must be non-empty and within length limits");
    }

    if (manifest.packs.length === 0) {
      issues.push("project must contain at least one pack");
    }

    if (manifest.packs.length > PROJECT_LIMITS.maxPacksPerProject) {
      issues.push(`project must contain at most ${PROJECT_LIMITS.maxPacksPerProject} packs`);
    }

    const packIds = new Set<string>();
    const frameIds = new Set<string>();
    const frameToPack = new Map<string, string>();

    for (const pack of manifest.packs) {
      if (!ProjectEntryIdValidator.isValid(pack.id)) {
        issues.push(`pack '${pack.id}' has an invalid id`);
      }

      if (packIds.has(pack.id)) {
        issues.push(`duplicate pack id '${pack.id}'`);
      }

      packIds.add(pack.id);

      if (pack.name.trim().length === 0 || pack.name.length > PROJECT_LIMITS.maxNameLength) {
        issues.push(`pack '${pack.id}' has an invalid name`);
      }

      if (pack.frameOrder.length > PROJECT_LIMITS.maxFramesPerPack) {
        issues.push(`pack '${pack.id}' exceeds the frame limit`);
      }

      const seenInOrder = new Set<string>();

      for (const frameId of pack.frameOrder) {
        if (seenInOrder.has(frameId)) {
          issues.push(`pack '${pack.id}' lists frame '${frameId}' twice`);
        }

        seenInOrder.add(frameId);

        const owner = frameToPack.get(frameId);

        if (owner !== undefined) {
          issues.push(`frame '${frameId}' is assigned to multiple packs`);

          continue;
        }

        frameToPack.set(frameId, pack.id);
      }
    }

    for (const frame of manifest.frames) {
      if (!ProjectEntryIdValidator.isValid(frame.id)) {
        issues.push(`frame '${frame.id}' has an invalid id`);
      }

      if (frameIds.has(frame.id)) {
        issues.push(`duplicate frame id '${frame.id}'`);
      }

      frameIds.add(frame.id);

      if (!packIds.has(frame.packId)) {
        issues.push(`frame '${frame.id}' references an unknown pack`);
      }

      if (frame.name.trim().length === 0 || frame.name.length > PROJECT_LIMITS.maxNameLength) {
        issues.push(`frame '${frame.id}' has an invalid name`);
      }

      for (const issue of FrameRectValidator.validate(frame.rect)) {
        issues.push(`frame '${frame.id}': ${issue}`);
      }

      for (const issue of FrameBackgroundValidator.validate(frame.background)) {
        issues.push(`frame '${frame.id}': ${issue}`);
      }
    }

    for (const [frameId, packId] of frameToPack) {
      if (!frameIds.has(frameId)) {
        issues.push(`pack '${packId}' orders a missing frame '${frameId}'`);
      }
    }

    for (const frameId of frameIds) {
      if (!frameToPack.has(frameId)) {
        issues.push(`frame '${frameId}' is not assigned to any pack`);
      }
    }

    if (manifest.sortingLayers !== undefined) {
      issues.push(...SortingLayerCatalog.validate(SortingLayerCatalog.normalize(manifest.sortingLayers)));
    }

    return issues;
  }

  static assertValid(manifest: ProjectManifest): void
  {
    const issues = ProjectManifestValidator.validate(manifest);

    if (issues.length > 0) {
      throw new Error(`invalid project manifest: ${issues.join("; ")}`);
    }
  }
}
