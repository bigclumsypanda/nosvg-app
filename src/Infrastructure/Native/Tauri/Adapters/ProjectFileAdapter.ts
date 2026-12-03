import { invoke } from "@tauri-apps/api/core";

import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { ProjectFileWireOpen } from "../Interfaces/ProjectFileWireOpen";
import type { ProjectFileWireProject } from "../Interfaces/ProjectFileWireProject";
import type { ProjectFileWireSaved } from "../Interfaces/ProjectFileWireSaved";
import { BinaryPayload } from "../Models/BinaryPayload";
import { ProjectReferenceWire } from "../Models/ProjectReferenceWire";

export class ProjectFileAdapter
{
  static create(): ProjectFilePort
  {
    return {
      async pickOpenProjectFile()
      {
        try {
          return await invoke<{ readonly path: string } | null>("project_file.pick_open");
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async pickSaveProjectFile(options?: { readonly suggestedName?: string })
      {
        try {
          return await invoke<{ readonly path: string } | null>("project_file.pick_save", {
            request: { suggestedName: options?.suggestedName ?? null },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async grantAssistantProjectPath(path: string, purpose: "open" | "save")
      {
        try {
          return await invoke<{ readonly path: string; readonly exists: boolean }>("project_file.grant_assistant", { request: { path, purpose } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async reserveLibraryProjectPath(name: string)
      {
        try {
          const reserved = await invoke<{ readonly path: string }>("project_library.reserve", { request: { name } });

          return reserved.path;
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async openProjectFile(path: string)
      {
        try {
          const opened = await invoke<ProjectFileWireOpen>("project_file.open", {
            request: { path },
          });

          try {
            return {
              fingerprint: opened.fingerprint,
              path: opened.path,
              project: ProjectFileAdapter.toProjectFile(opened.project),
            };
          } catch (error) {
            throw new DocumentStoreError("invalid_archive", error instanceof Error ? error.message : String(error));
          }
        } catch (error) {
          if (error instanceof DocumentStoreError) {
            throw error;
          }

          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async saveProjectFile(request)
      {
        try {
          const entries = ProjectFileSerializer.toEntries(request.project);
          const frames: Record<string, unknown> = {};

          for (const [frameId, manifestJson] of Object.entries(entries.frameManifestJson)) {
            frames[frameId] = {
              artwork: entries.frameArtwork[frameId],
              manifest: JSON.parse(manifestJson) as unknown,
              preview: BinaryPayload.toArray(entries.framePreview[frameId] ?? null),
              references: BinaryPayload.toArrayMap(entries.frameReferences[frameId] ?? {}),
            };
          }

          return await invoke<ProjectFileWireSaved>("project_file.save", {
            request: {
              expectedFingerprint: request.expectedFingerprint,
              frames,
              instructions: entries.agent.instructions,
              manifest: JSON.parse(entries.manifestJson) as unknown,
              mcp: entries.agent.mcp,
              path: request.path,
              references: ProjectReferenceWire.toWire(entries.agent),
              agentSettings: entries.agent.settings,
              revision: request.revision,
              skillBodies: entries.agent.skillBodies,
              skillResources: entries.agent.skillResources,
              skillsIndex: entries.agent.skillsIndex,
              filesIndex: entries.filesIndex,
              sourcePath: request.sourcePath ?? null,
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }

  private static toProjectFile(project: ProjectFileWireProject): ProjectFile
  {
    const frameManifestJson: Record<string, string> = {};
    const frameArtwork: Record<string, string> = {};
    const framePreview: Record<string, Uint8Array> = {};
    const frameReferences: Record<string, Record<string, Uint8Array>> = {};

    for (const [frameId, frame] of Object.entries(project.frames)) {
      frameManifestJson[frameId] = JSON.stringify(frame.manifest);
      frameArtwork[frameId] = frame.artwork;
      const preview = BinaryPayload.toBytes(frame.preview);

      if (preview !== null) {
        framePreview[frameId] = preview;
      }

      frameReferences[frameId] = BinaryPayload.toBytesMap(frame.references);
    }

    return ProjectFileSerializer.fromEntries({
      agent: {
        instructions: project.instructions ?? null,
        mcp: project.mcp ?? null,
        settings: project.agentSettings ?? null,
        ...ProjectReferenceWire.fromWire(project.references),
        skillBodies: project.skillBodies ?? {},
        skillResources: project.skillResources ?? {},
        skillsIndex: project.skillsIndex ?? null,
      },
      frameArtwork,
      frameManifestJson,
      framePreview,
      frameReferences,
      manifestJson: JSON.stringify(project.manifest),
      filesIndex: project.filesIndex ?? null,
    }, new Date().toISOString());
  }
}
