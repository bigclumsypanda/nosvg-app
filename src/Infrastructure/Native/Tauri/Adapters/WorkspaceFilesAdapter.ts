import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { PickedWorkspaceFiles } from "@/Application/Ports/Interfaces/PickedWorkspaceFiles";
import type { StoredWorkspaceFile } from "@/Application/Ports/Interfaces/StoredWorkspaceFile";
import type { WorkspaceFilePort } from "@/Application/Ports/Interfaces/WorkspaceFilePort";

import { BinaryPayload } from "../Models/BinaryPayload";

export class WorkspaceFilesAdapter
{
  static create(): WorkspaceFilePort
  {
    return {
      pickWorkspaceFiles: () => WorkspaceFilesAdapter.call<PickedWorkspaceFiles | null>("project_files.pick"),

      importDroppedWorkspaceFiles: (paths) => WorkspaceFilesAdapter.call<PickedWorkspaceFiles>("project_files.import_dropped", { request: { paths } }),

      importWorkspaceFile: (name, bytes) => WorkspaceFilesAdapter.call<StoredWorkspaceFile>("project_files.import", { request: { name, dataBase64: BinaryPayload.toBase64(bytes) } }),

      async readWorkspaceFile(sha256)
      {
        return new Uint8Array(await WorkspaceFilesAdapter.call<ArrayBuffer>("project_files.read", { request: { sha256 } }));
      },

      async exportWorkspaceFile(sha256, suggestedName)
      {
        return (await WorkspaceFilesAdapter.call<unknown>("project_files.export", { request: { sha256, suggestedName } })) !== null;
      },
    };
  }

  private static async call<T>(command: string, args?: Record<string, unknown>): Promise<T>
  {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }
}
