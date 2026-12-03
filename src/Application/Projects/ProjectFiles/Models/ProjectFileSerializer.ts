import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import type { ProjectFileEntries } from "../Interfaces/ProjectFileEntries";
import { AgentEntriesMapper } from "./AgentEntriesMapper";
import { CanonicalJson } from "./CanonicalJson";
import { ProjectFileValidator } from "./ProjectFileValidator";
import { ProjectManifestMapper } from "./ProjectManifestMapper";
import { WorkspaceFileIndexCodec } from "./WorkspaceFileIndexCodec";

export class ProjectFileSerializer
{
  static toEntries(project: ProjectFile): ProjectFileEntries
  {
    const agent = AgentEntriesMapper.toEntries(project.agentConfiguration);
    ProjectFileValidator.assertNoSecrets(agent.mcp);
    const manifest = ProjectManifestMapper.toManifest(project);
    const frameManifestJson: Record<string, string> = {};
    const frameArtwork: Record<string, string> = {};
    const framePreview: Record<string, Uint8Array> = {};
    const frameReferences: Record<string, Record<string, Uint8Array>> = {};
    const frameIds = [...project.frames.map((frame) => frame.id as string)].sort();

    for (const frameId of frameIds) {
      const frame = project.frames.find((candidate) => (candidate.id as string) === frameId);

      if (frame === undefined) {
        continue;
      }

      frameManifestJson[frameId] = CanonicalJson.stringify(frame.content.manifest);
      frameArtwork[frameId] = frame.content.artwork;

      if (frame.content.preview !== null) {
        framePreview[frameId] = frame.content.preview;
      }

      frameReferences[frameId] = { ...(frame.content.references as Record<string, Uint8Array>) };
    }

    return {
      agent,
      frameArtwork,
      frameManifestJson,
      framePreview,
      frameReferences,
      manifestJson: CanonicalJson.stringify(manifest),
      filesIndex: WorkspaceFileIndexCodec.encode(project.files),
    };
  }

  static fromEntries(entries: ProjectFileEntries, now: string): ProjectFile
  {
    const manifest = ProjectFileValidator.parseManifest(entries.manifestJson);
    ProjectFileValidator.assertNoSecrets(entries.agent.mcp);
    const manifestFrameIds = new Set(manifest.frames.map((frame) => frame.id as string));

    const entryFrameIds = new Set([
      ...Object.keys(entries.frameManifestJson),
      ...Object.keys(entries.frameArtwork),
    ]);

    for (const frameId of entryFrameIds) {
      if (!manifestFrameIds.has(frameId)) {
        throw new Error(`orphan frame entry '${frameId}' is not referenced by the project manifest`);
      }
    }

    for (const frameId of manifestFrameIds) {
      if (entries.frameManifestJson[frameId] === undefined) {
        throw new Error(`manifest references missing frame manifest '${frameId}'`);
      }

      if (entries.frameArtwork[frameId] === undefined) {
        throw new Error(`manifest references missing frame artwork '${frameId}'`);
      }
    }

    const frames: Frame[] = manifest.frames.map((record) => {
      const manifestJson = entries.frameManifestJson[record.id as string] as string;
      const artwork = entries.frameArtwork[record.id as string] as string;
      const contentManifest = CanonicalJson.parse(manifestJson) as NoSvgManifest;

      return {
        background: record.background,
        content: {
          artwork,
          manifest: contentManifest,
          preview: entries.framePreview[record.id as string] ?? null,
          references: entries.frameReferences[record.id as string] ?? {},
        },
        id: record.id,
        name: record.name,
        packId: record.packId,
        rect: { ...record.rect },
        settings: { ...record.settings },
      };
    });

    const agentConfiguration = AgentEntriesMapper.fromEntries(entries.agent, now);

    return {
      agentConfiguration,
      createdAt: manifest.project.createdAt,
      files: WorkspaceFileIndexCodec.decode(entries.filesIndex),
      frames,
      id: manifest.project.id,
      name: manifest.project.name,
      packs: manifest.packs.map((pack) => ({
        frameOrder: [...pack.frameOrder],
        id: pack.id,
        name: pack.name,
        settings: { ...pack.settings },
      })),
      sortingLayers: SortingLayerCatalog.normalize(manifest.sortingLayers),
      projectSettings: { ...manifest.projectSettings },
      updatedAt: manifest.project.updatedAt,
    };
  }

  static assertRoundTrips(project: ProjectFile, now: string): void
  {
    ProjectFileSerializer.fromEntries(ProjectFileSerializer.toEntries(project), now);
  }
}
