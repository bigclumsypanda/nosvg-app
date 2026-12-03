import type { ProjectReferenceLibrary } from "@/Domain/Project/Interfaces/ProjectReferenceLibrary";
import type { ProjectReferenceSnapshot } from "@/Domain/Project/Interfaces/ProjectReferenceSnapshot";

import { ProjectReferenceImageSignature } from "../../References/Models/ProjectReferenceImageSignature";
import type { ReferenceEntries } from "../Interfaces/ReferenceEntries";
import type { ReferenceIndexItem } from "../Interfaces/ReferenceIndexItem";

export class ReferenceEntriesMapper
{
  static toEntries(library: ProjectReferenceLibrary): ReferenceEntries
  {
    if (!library.enabled && library.items.length === 0) {
      return { referencesIndex: null, referenceImages: {} };
    }

    const items = [...library.items].sort((a, b) => a.position - b.position);
    const referenceImages: Record<string, Uint8Array> = {};
    const index: ReferenceIndexItem[] = [];

    for (const item of items) {
      const file = `${item.id}.${ProjectReferenceImageSignature.extension(item.mediaType)}`;
      referenceImages[file] = item.data;

      index.push({
        createdAt: item.createdAt,
        description: item.description,
        file,
        height: item.height,
        id: item.id,
        name: item.name,
        position: item.position,
        updatedAt: item.updatedAt,
        width: item.width,
      });
    }

    return { referencesIndex: JSON.stringify({ enabled: library.enabled, items: index }), referenceImages };
  }

  static fromEntries(entries: ReferenceEntries, now: string): ProjectReferenceLibrary
  {
    if (entries.referencesIndex === null) {
      return { enabled: false, items: [] };
    }

    const parsed = JSON.parse(entries.referencesIndex) as { readonly enabled: boolean; readonly items: readonly Partial<ReferenceIndexItem>[] };
    const items: ProjectReferenceSnapshot[] = [];

    for (const item of parsed.items) {
      const snapshot = ReferenceEntriesMapper.toSnapshot(item, entries.referenceImages, now);

      if (snapshot !== null) {
        items.push(snapshot);
      }
    }

    return { enabled: parsed.enabled === true, items };
  }

  private static toSnapshot(item: Partial<ReferenceIndexItem>, images: Readonly<Record<string, Uint8Array>>, now: string): ProjectReferenceSnapshot | null
  {
    const data = item.file === undefined ? undefined : images[item.file];
    const mediaType = data === undefined ? null : ProjectReferenceImageSignature.detect(data);

    if (item.id === undefined || data === undefined || mediaType === null) {
      return null;
    }

    return {
      createdAt: item.createdAt ?? now,
      data,
      description: item.description ?? "",
      height: item.height ?? 0,
      id: item.id,
      mediaType,
      name: item.name ?? item.id,
      position: item.position ?? 0,
      updatedAt: item.updatedAt ?? now,
      width: item.width ?? 0,
    };
  }
}
