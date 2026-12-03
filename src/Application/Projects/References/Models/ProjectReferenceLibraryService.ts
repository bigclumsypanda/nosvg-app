import type { ProjectReferenceSnapshot } from "@/Domain/Project/Interfaces/ProjectReferenceSnapshot";

import type { ProjectFileAccessor } from "../../ProjectFiles/Interfaces/ProjectFileAccessor";
import { ProjectReferenceError } from "../Errors/ProjectReferenceError";
import type { ProjectReferenceClock } from "../Interfaces/ProjectReferenceClock";
import type { ProjectReferenceDraft } from "../Interfaces/ProjectReferenceDraft";
import type { ProjectReferenceImage } from "../Interfaces/ProjectReferenceImage";
import type { ProjectReferenceIssue } from "../Interfaces/ProjectReferenceIssue";
import type { ProjectReferenceLibraryState } from "../Interfaces/ProjectReferenceLibraryState";
import type { ProjectReferencePage } from "../Interfaces/ProjectReferencePage";
import type { ProjectReferenceSummary } from "../Interfaces/ProjectReferenceSummary";
import type { ProjectReferenceMoveDirection } from "../Types/ProjectReferenceMoveDirection";
import { ProjectReferenceSearch } from "./ProjectReferenceSearch";
import { ProjectReferenceSummaryMapper } from "./ProjectReferenceSummaryMapper";
import { ProjectReferenceValidator } from "./ProjectReferenceValidator";

export class ProjectReferenceLibraryService
{
  private readonly accessor: ProjectFileAccessor;
  private readonly clock: ProjectReferenceClock;

  constructor(accessor: ProjectFileAccessor, clock: ProjectReferenceClock)
  {
    this.accessor = accessor;
    this.clock = clock;
  }

  state(): ProjectReferenceLibraryState
  {
    const library = this.library();
    const items = [...library.items].sort((a, b) => a.position - b.position);

    return {
      enabled: library.enabled,
      items: items.map((item) => ProjectReferenceSummaryMapper.toSummary(item)),
      totalBytes: items.reduce((sum, item) => sum + item.data.byteLength, 0),
    };
  }

  isEnabled(): boolean
  {
    return this.library().enabled;
  }

  setEnabled(enabled: boolean): ProjectReferenceLibraryState
  {
    this.commit({ enabled, items: this.library().items }, enabled ? "Enable references" : "Disable references");

    return this.state();
  }

  create(draft: ProjectReferenceDraft): ProjectReferenceSummary
  {
    const items = this.library().items;
    const image = this.validated(draft, items, null);
    const now = this.clock.now();

    const created: ProjectReferenceSnapshot = {
      id: this.clock.newId(),
      name: ProjectReferenceValidator.normalizeName(draft.name),
      description: draft.description.trim(),
      mediaType: image.mediaType,
      width: image.width,
      height: image.height,
      position: items.reduce((max, item) => Math.max(max, item.position + 1), 0),
      createdAt: now,
      updatedAt: now,
      data: image.bytes,
    };

    this.commitItems([...items, created], "Add reference");

    return ProjectReferenceSummaryMapper.toSummary(created);
  }

  update(id: string, draft: ProjectReferenceDraft): ProjectReferenceSummary
  {
    const items = this.library().items;
    const current = this.require(id);
    const image = draft.image === null ? null : this.validated(draft, items, id);

    if (image === null) {
      this.assertValid(draft, items, id);
    }

    const updated: ProjectReferenceSnapshot = {
      ...current,
      name: ProjectReferenceValidator.normalizeName(draft.name),
      description: draft.description.trim(),
      updatedAt: this.clock.now(),
      ...(image === null ? {} : { mediaType: image.mediaType, width: image.width, height: image.height, data: image.bytes }),
    };

    this.commitItems(items.map((item) => (item.id === id ? updated : item)), "Edit reference");

    return ProjectReferenceSummaryMapper.toSummary(updated);
  }

  remove(id: string): void
  {
    this.require(id);
    this.commitItems(this.library().items.filter((item) => item.id !== id), "Delete reference");
  }

  move(id: string, direction: ProjectReferenceMoveDirection): void
  {
    const ordered = [...this.library().items].sort((a, b) => a.position - b.position);
    const index = ordered.findIndex((item) => item.id === id);
    const target = direction === "up" ? index - 1 : index + 1;
    const moving = ordered[index];
    const other = ordered[target];

    if (moving === undefined || other === undefined) {
      return;
    }

    ordered[index] = other;
    ordered[target] = moving;
    this.commitItems(ordered.map((item, position) => (item.position === position ? item : { ...item, position })), "Reorder references");
  }

  validate(draft: ProjectReferenceDraft, editingId: string | null): readonly ProjectReferenceIssue[]
  {
    return ProjectReferenceValidator.validate(draft, this.library().items, editingId);
  }

  image(id: string): ProjectReferenceImage | null
  {
    const item = this.library().items.find((candidate) => candidate.id === id);

    return item === undefined ? null : ProjectReferenceLibraryService.toImage(item);
  }

  search(request: { readonly query?: string; readonly offset?: number; readonly limit?: number }): ProjectReferencePage
  {
    return ProjectReferenceSearch.page(this.library().items, request);
  }

  findByName(name: string): { readonly summary: ProjectReferenceSummary; readonly image: ProjectReferenceImage } | null
  {
    const key = ProjectReferenceValidator.normalizeName(name).toLowerCase();
    const item = this.library().items.find((candidate) => candidate.name.toLowerCase() === key);

    if (item === undefined) {
      return null;
    }

    return { summary: ProjectReferenceSummaryMapper.toSummary(item), image: ProjectReferenceLibraryService.toImage(item) };
  }

  private library(): { readonly enabled: boolean; readonly items: readonly ProjectReferenceSnapshot[] }
  {
    return this.accessor.get().agentConfiguration.references;
  }

  private require(id: string): ProjectReferenceSnapshot
  {
    const item = this.library().items.find((candidate) => candidate.id === id);

    if (item === undefined) {
      throw new Error(`reference '${id}' does not exist`);
    }

    return item;
  }

  private validated(draft: ProjectReferenceDraft, items: readonly ProjectReferenceSnapshot[], editingId: string | null): ProjectReferenceImage
  {
    this.assertValid(draft, items, editingId);

    if (draft.image === null) {
      throw new ProjectReferenceError("a reference needs an image", [{ code: "image_required", field: "image" }]);
    }

    return draft.image;
  }

  private assertValid(draft: ProjectReferenceDraft, items: readonly ProjectReferenceSnapshot[], editingId: string | null): void
  {
    const issues = ProjectReferenceValidator.validate(draft, items, editingId);

    if (issues.length > 0) {
      throw new ProjectReferenceError("the reference is invalid", issues);
    }
  }

  private commitItems(items: readonly ProjectReferenceSnapshot[], summary: string): void
  {
    this.commit({ enabled: this.library().enabled, items }, summary);
  }

  private commit(references: { readonly enabled: boolean; readonly items: readonly ProjectReferenceSnapshot[] }, summary: string): void
  {
    const project = this.accessor.get();

    this.accessor.update(
      {
        ...project,
        agentConfiguration: { ...project.agentConfiguration, references },
        updatedAt: this.clock.now(),
      },
      summary,
      "agent:references",
    );
  }

  private static toImage(item: ProjectReferenceSnapshot): ProjectReferenceImage
  {
    return { bytes: item.data, mediaType: item.mediaType, width: item.width, height: item.height };
  }
}
