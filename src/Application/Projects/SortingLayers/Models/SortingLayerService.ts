import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { LayerSortingRecord } from "@/Domain/Sorting/Models/LayerSortingRecord";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import type { SortingLayerDraft } from "../Interfaces/SortingLayerDraft";
import { SortingLayerError } from "./SortingLayerError";
import { SortingLayerListPlanner } from "./SortingLayerListPlanner";

export class SortingLayerService
{
  static list(project: ProjectFile): readonly SortingLayer[]
  {
    return SortingLayerCatalog.normalize(project.sortingLayers);
  }

  static replace(coordinator: ProjectTransactionCoordinator, drafts: readonly SortingLayerDraft[], summary = "Edit sorting layers"): readonly SortingLayer[]
  {
    const project = coordinator.state;
    const current = SortingLayerService.list(project);
    const next = SortingLayerListPlanner.plan(current, drafts);

    if (SortingLayerService.sameList(current, next)) {
      return current;
    }

    const kept = new Set(next.map((layer) => layer.id));
    const removed = new Set(current.filter((layer) => !kept.has(layer.id)).map((layer) => layer.id));
    const now = new Date().toISOString();

    coordinator.commitMetadata(
      {
        ...project,
        sortingLayers: next,
        frames: removed.size === 0 ? project.frames : project.frames.map((frame) => SortingLayerService.withoutReferences(frame, removed, now)),
        updatedAt: now,
      },
      summary,
      "project.sorting-layers",
    );

    return next;
  }

  static add(coordinator: ProjectTransactionCoordinator, name: string): SortingLayer
  {
    const current = SortingLayerService.list(coordinator.state);
    const next = SortingLayerService.replace(coordinator, [...current, { name }], "Add sorting layer");
    const added = next.find((layer) => !current.some((existing) => existing.id === layer.id));

    if (added === undefined) {
      throw new SortingLayerError("invalid-name", "the sorting layer was not added");
    }

    return added;
  }

  static rename(coordinator: ProjectTransactionCoordinator, id: string, name: string): void
  {
    const current = SortingLayerService.list(coordinator.state);

    SortingLayerService.replace(coordinator, current.map((layer) => layer.id === id ? { id, name } : layer), "Rename sorting layer");
  }

  static move(coordinator: ProjectTransactionCoordinator, id: string, index: number): void
  {
    const current = [...SortingLayerService.list(coordinator.state)];
    const from = current.findIndex((layer) => layer.id === id);
    const moved = current[from];

    if (moved === undefined) {
      throw new SortingLayerError("unknown-layer", `sorting layer '${id}' does not exist`);
    }

    current.splice(from, 1);
    current.splice(Math.max(0, Math.min(index, current.length)), 0, moved);
    SortingLayerService.replace(coordinator, current, "Reorder sorting layers");
  }

  static remove(coordinator: ProjectTransactionCoordinator, id: string): void
  {
    const current = SortingLayerService.list(coordinator.state);

    SortingLayerService.replace(coordinator, current.filter((layer) => layer.id !== id), "Remove sorting layer");
  }

  static usage(project: ProjectFile): ReadonlyMap<string, number>
  {
    const counts = new Map<string, number>();

    for (const frame of project.frames) {
      for (const record of Object.values(frame.content.manifest.layers)) {
        if (record.sortingLayer !== undefined) {
          counts.set(record.sortingLayer, (counts.get(record.sortingLayer) ?? 0) + 1);
        }
      }
    }

    return counts;
  }

  private static withoutReferences(frame: Frame, removed: ReadonlySet<string>, now: string): Frame
  {
    const layers = frame.content.manifest.layers;
    const affected = Object.values(layers).some((record) => record.sortingLayer !== undefined && removed.has(record.sortingLayer));

    if (!affected) {
      return frame;
    }

    const cleaned: Record<string, LayerMetadata> = {};

    for (const [id, record] of Object.entries(layers)) {
      if (record.sortingLayer === undefined || !removed.has(record.sortingLayer)) {
        cleaned[id] = record;
        continue;
      }

      cleaned[id] = LayerSortingRecord.apply(record, { sortingLayer: null });
    }

    const manifest = { ...frame.content.manifest, layers: cleaned, document: { ...frame.content.manifest.document, updatedAt: now } };

    return { ...frame, content: { ...frame.content, manifest } };
  }

  private static sameList(left: readonly SortingLayer[], right: readonly SortingLayer[]): boolean
  {
    return left.length === right.length && left.every((layer, index) => layer.id === right[index]?.id && layer.name === right[index]?.name);
  }
}
