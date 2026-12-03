import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { ProjectRecoveryPort } from "@/Application/Ports/Interfaces/ProjectRecoveryPort";
import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import type { ProjectRecoveryMeta } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoveryMeta";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

import type { NativeProjectRecoveryMeta } from "../Interfaces/NativeProjectRecoveryMeta";
import type { ProjectReferenceWireEntries } from "../Interfaces/ProjectReferenceWireEntries";
import { BinaryPayload } from "../Models/BinaryPayload";
import { ProjectReferenceWire } from "../Models/ProjectReferenceWire";

export class ProjectRecoveryAdapter
{
  static create(): ProjectRecoveryPort
  {
    return {
      async writeProjectRecovery(input): Promise<void>
      {
        try {
          const entries = ProjectFileSerializer.toEntries(input.project);
          const frames: Record<string, unknown> = {};

          for (const [frameId, manifestJson] of Object.entries(entries.frameManifestJson)) {
            frames[frameId] = {
              artwork: entries.frameArtwork[frameId],
              manifest: JSON.parse(manifestJson) as unknown,
              preview: BinaryPayload.toArray(entries.framePreview[frameId] ?? null),
              references: BinaryPayload.toArrayMap(entries.frameReferences[frameId] ?? {}),
            };
          }

          await invoke<void>("project_recovery.write", {
            request: {
              canonicalPath: input.canonicalPath,
              frames,
              instructions: entries.agent.instructions,
              manifest: JSON.parse(entries.manifestJson) as unknown,
              mcp: entries.agent.mcp,
              persistedRevision: input.persistedRevision,
              references: ProjectReferenceWire.toWire(entries.agent),
              agentSettings: entries.agent.settings,
              revision: input.revision,
              skillBodies: entries.agent.skillBodies,
              skillResources: entries.agent.skillResources,
              skillsIndex: entries.agent.skillsIndex,
              filesIndex: entries.filesIndex,
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async openProjectRecovery(projectId): Promise<{ readonly project: ProjectFile; readonly meta: ProjectRecoveryMeta }>
      {
        try {
          const opened = await invoke<{
            readonly project: {
              readonly manifest: unknown;
              readonly frames: Record<string, { readonly manifest: unknown; readonly artwork: string; readonly preview: unknown; readonly references: unknown }>;
              readonly instructions?: string | null;
              readonly skillsIndex?: string | null;
              readonly skillBodies?: Record<string, string>;
              readonly skillResources?: Record<string, Record<string, string>>;
              readonly mcp?: string | null;
              readonly agentSettings?: string | null;
              readonly references?: ProjectReferenceWireEntries;
              readonly filesIndex?: string | null;
            };
            readonly meta: NativeProjectRecoveryMeta;
          }>("project_recovery.open", { request: { projectId } });

          const frameManifestJson: Record<string, string> = {};
          const frameArtwork: Record<string, string> = {};
          const framePreview: Record<string, Uint8Array> = {};
          const frameReferences: Record<string, Record<string, Uint8Array>> = {};

          for (const [frameId, frame] of Object.entries(opened.project.frames)) {
            frameManifestJson[frameId] = JSON.stringify(frame.manifest);
            frameArtwork[frameId] = frame.artwork;
            const preview = BinaryPayload.toBytes(frame.preview);

            if (preview !== null) {
              framePreview[frameId] = preview;
            }

            frameReferences[frameId] = BinaryPayload.toBytesMap(frame.references);
          }

          const project = ProjectFileSerializer.fromEntries({
            agent: {
              instructions: opened.project.instructions ?? null,
              mcp: opened.project.mcp ?? null,
              settings: opened.project.agentSettings ?? null,
              ...ProjectReferenceWire.fromWire(opened.project.references),
              skillBodies: opened.project.skillBodies ?? {},
              skillResources: opened.project.skillResources ?? {},
              skillsIndex: opened.project.skillsIndex ?? null,
            },
            frameArtwork,
            frameManifestJson,
            framePreview,
            frameReferences,
            manifestJson: JSON.stringify(opened.project.manifest),
            filesIndex: opened.project.filesIndex ?? null,
          }, new Date().toISOString());

          return { project, meta: ProjectRecoveryAdapter.meta(opened.meta) };
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async listProjectRecovery(): Promise<{ readonly records: readonly ProjectRecoveryMeta[]; readonly diagnostics: readonly string[] }>
      {
        try {
          const listed = await invoke<{
            readonly records: readonly NativeProjectRecoveryMeta[];
            readonly diagnostics: readonly string[];
          }>("project_recovery.list", { request: {} });

          return { records: listed.records.map((record) => ProjectRecoveryAdapter.meta(record)), diagnostics: listed.diagnostics };
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async retireProjectRecovery(projectId: ProjectId, persistedRevision: number): Promise<void>
      {
        try {
          await invoke<void>("project_recovery.retire", { request: { projectId, persistedRevision } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async deleteProjectRecovery(projectId: ProjectId): Promise<void>
      {
        try {
          await invoke<void>("project_recovery.delete", { request: { projectId } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async runProjectRecoveryRetention(): Promise<{ readonly removed: number; readonly remaining: number }>
      {
        try {
          return await invoke<{ readonly removed: number; readonly remaining: number }>("project_recovery.retention", { request: {} });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }

  private static meta(raw: NativeProjectRecoveryMeta): ProjectRecoveryMeta
  {
    return { ...raw, canonicalPath: raw.canonicalPath ?? null };
  }
}
